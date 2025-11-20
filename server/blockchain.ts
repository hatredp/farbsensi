import { createPublicClient, http, decodeEventLog } from "viem";
import { base } from "viem/chains";
import fs from "fs";
import path from "path";

const DEPLOYMENT_FILE = path.join(process.cwd(), "deployment-mainnet.json");
const ABI_FILE = path.join(process.cwd(), "build/DailyCheckIn.abi.json");

let CONTRACT_ADDRESS: `0x${string}` | null = null;
let CONTRACT_ABI: any[] = [];

function loadContractConfig() {
  if (CONTRACT_ADDRESS && CONTRACT_ABI.length > 0) {
    return;
  }

  try {
    const deployment = JSON.parse(fs.readFileSync(DEPLOYMENT_FILE, "utf8"));
    CONTRACT_ADDRESS = deployment.contractAddress as `0x${string}`;
    CONTRACT_ABI = JSON.parse(fs.readFileSync(ABI_FILE, "utf8"));
    console.log(`[Blockchain] Loaded contract at ${CONTRACT_ADDRESS}`);
  } catch (error) {
    console.error("[Blockchain] Failed to load contract config:", error);
    throw new Error("Contract not deployed. Run: tsx scripts/deploy.ts mainnet");
  }
}

function getPublicClient() {
  return createPublicClient({
    chain: base,
    transport: http("https://base.llamarpc.com", {
      retryCount: 3,
      retryDelay: 1000,
    }),
  });
}

export interface VerificationResult {
  isValid: boolean;
  fid?: number;
  wallet?: string;
  dateHash?: string;
  timestamp?: number;
  error?: string;
}

export async function verifyCheckInTransaction(
  txHash: string,
  expectedFid: number,
  expectedDate: string
): Promise<VerificationResult> {
  try {
    loadContractConfig();

    if (!CONTRACT_ADDRESS) {
      return { isValid: false, error: "Contract not configured" };
    }

    const publicClient = getPublicClient();

    const receipt = await publicClient.getTransactionReceipt({
      hash: txHash as `0x${string}`,
    });

    if (receipt.status !== "success") {
      return { isValid: false, error: "Transaction failed" };
    }

    if (receipt.to?.toLowerCase() !== CONTRACT_ADDRESS.toLowerCase()) {
      return { isValid: false, error: "Transaction not sent to check-in contract" };
    }

    const checkInEventAbi = CONTRACT_ABI.find(
      (item: any) => item.type === 'event' && item.name === 'CheckInRecorded'
    );

    if (!checkInEventAbi) {
      return { isValid: false, error: "CheckInRecorded event not found in ABI" };
    }

    const matchingLogs = receipt.logs.filter(
      (log) => log.address.toLowerCase() === CONTRACT_ADDRESS!.toLowerCase() &&
      log.topics.length === 4
    );

    if (matchingLogs.length === 0) {
      return { isValid: false, error: "No check-in event found" };
    }

    const { keccak256, stringToBytes, toHex } = await import("viem");
    const expectedDateHash = keccak256(stringToBytes(expectedDate));

    console.log(`[Blockchain] Verifying transaction ${txHash}`);
    console.log(`[Blockchain] Expected FID: ${expectedFid}, Expected Date: ${expectedDate}`);
    console.log(`[Blockchain] Expected Date Hash: ${expectedDateHash}`);

    const transaction = await publicClient.getTransaction({
      hash: txHash as `0x${string}`,
    });

    let validLog: { eventName: string; args: any } | null = null;

    for (const log of matchingLogs) {
      try {
        const decoded = decodeEventLog({
          abi: [checkInEventAbi],
          data: log.data,
          topics: log.topics,
        }) as { eventName: string; args: any };

        if (decoded.eventName !== "CheckInRecorded") {
          console.log(`[Blockchain] Skipping non-CheckInRecorded event`);
          continue;
        }

        const args = decoded.args;
        const fid = Number(args.fid);

        console.log(`[Blockchain] Found CheckInRecorded event:`);
        console.log(`[Blockchain]   FID: ${fid}, Wallet: ${args.wallet}`);
        console.log(`[Blockchain]   Date Hash from event: ${args.dateHash}`);
        console.log(`[Blockchain]   Expected Date Hash: ${expectedDateHash}`);
        console.log(`[Blockchain]   Hashes match: ${args.dateHash === expectedDateHash}`);

        if (fid !== expectedFid) {
          console.log(`[Blockchain] FID mismatch: ${fid} !== ${expectedFid}`);
          continue;
        }

        if (args.dateHash !== expectedDateHash) {
          console.log(`[Blockchain] Date hash mismatch!`);
          console.log(`[Blockchain]   Event hash: ${args.dateHash}`);
          console.log(`[Blockchain]   Expected:   ${expectedDateHash}`);
          continue;
        }

        if (args.wallet.toLowerCase() !== transaction.from.toLowerCase()) {
          continue;
        }

        validLog = decoded;
        break;
      } catch (error) {
        continue;
      }
    }

    if (!validLog) {
      return { 
        isValid: false, 
        error: "No valid CheckInRecorded event found matching FID, date, and wallet" 
      };
    }

    const args = validLog.args;
    const fid = Number(args.fid);

    const fidWallet = (await publicClient.readContract({
      address: CONTRACT_ADDRESS,
      abi: CONTRACT_ABI,
      functionName: "getFidWallet",
      args: [BigInt(fid)],
    }) as unknown) as `0x${string}`;

    if (transaction.from.toLowerCase() !== fidWallet.toLowerCase()) {
      return {
        isValid: false,
        error: "Transaction sender does not match registered wallet for FID"
      };
    }

    console.log(`[Blockchain] Transaction ${txHash} verified for FID ${fid} on ${expectedDate}`);

    return {
      isValid: true,
      fid,
      wallet: args.wallet,
      dateHash: args.dateHash,
      timestamp: Number(args.timestamp),
    };
  } catch (error: any) {
    console.error("[Blockchain] Error verifying transaction:", error);
    return { isValid: false, error: error.message || "Verification failed" };
  }
}

export async function hasCheckedInOnChain(
  fid: number,
  date: string
): Promise<boolean> {
  try {
    loadContractConfig();

    if (!CONTRACT_ADDRESS) {
      return false;
    }

    const publicClient = getPublicClient();

    const hasCheckedIn = await publicClient.readContract({
      address: CONTRACT_ADDRESS,
      abi: CONTRACT_ABI,
      functionName: "hasCheckedIn",
      args: [BigInt(fid), date],
    });

    return Boolean(hasCheckedIn);
  } catch (error) {
    console.error("[Blockchain] Error checking check-in status:", error);
    return false;
  }
}

export interface BlockchainCheckIn {
  fid: number;
  dateString: string;
  wallet: string;
  timestamp: number;
  txHash: string;
}

export async function scanCheckInsFromBlockchain(
  fid: number,
  fromBlock?: bigint
): Promise<BlockchainCheckIn[]> {
  try {
    loadContractConfig();

    if (!CONTRACT_ADDRESS) {
      throw new Error("Contract not configured");
    }

    const publicClient = getPublicClient();
    
    const latestBlock = await publicClient.getBlockNumber();
    
    // Smart default: scan last 3 days for speed (Base: ~1 block per 2 seconds)
    // 3 days * 24 hours * 60 min * 60 sec / 2 sec per block = ~129,600 blocks
    // User can override with fromBlock parameter for historical recovery
    const THREE_DAYS_BLOCKS = 129600n;
    const DEPLOYMENT_BLOCK = BigInt(22474800); // Contract deployed Nov 18, 2025
    
    let startBlock: bigint;
    if (fromBlock !== undefined) {
      // User-specified starting block
      startBlock = fromBlock;
    } else if (latestBlock > THREE_DAYS_BLOCKS) {
      // Default: last 3 days
      startBlock = latestBlock - THREE_DAYS_BLOCKS;
    } else {
      // Fallback to deployment if chain is < 3 days old
      startBlock = DEPLOYMENT_BLOCK;
    }

    console.log(`[Blockchain] Scanning for FID ${fid} from block ${startBlock} to ${latestBlock}`);

    // Get CheckInRecorded event signature
    const checkInEventAbi = CONTRACT_ABI.find(
      (item: any) => item.type === 'event' && item.name === 'CheckInRecorded'
    );

    if (!checkInEventAbi) {
      throw new Error("CheckInRecorded event not found in ABI");
    }

    // Query in chunks of 1000 blocks (RPC limit)
    const CHUNK_SIZE = 1000n;
    const allLogs: any[] = [];
    
    let currentBlock = startBlock;
    while (currentBlock <= latestBlock) {
      const toBlock = currentBlock + CHUNK_SIZE > latestBlock 
        ? latestBlock 
        : currentBlock + CHUNK_SIZE - 1n;

      console.log(`[Blockchain] Querying blocks ${currentBlock} to ${toBlock}`);

      const logs = await publicClient.getLogs({
        address: CONTRACT_ADDRESS,
        event: checkInEventAbi,
        fromBlock: currentBlock,
        toBlock: toBlock,
      });

      allLogs.push(...logs);
      currentBlock = toBlock + 1n;
    }

    console.log(`[Blockchain] Found ${allLogs.length} total CheckInRecorded events`);

    const checkIns: BlockchainCheckIn[] = [];
    const { keccak256, stringToBytes } = await import("viem");

    for (const log of allLogs) {
      try {
        const decoded = decodeEventLog({
          abi: [checkInEventAbi],
          data: log.data,
          topics: log.topics,
        }) as any;

        const eventFid = Number(decoded.args.fid);
        
        // Filter by FID
        if (eventFid !== fid) {
          continue;
        }

        // We need to reverse-lookup the date string from the dateHash
        // Since we can't directly reverse keccak256, we'll get it from transaction input
        const tx = await publicClient.getTransaction({ hash: log.transactionHash });
        
        // Decode transaction input using ABI-aware function decoding
        let dateString: string;
        try {
          const { decodeFunctionData } = await import("viem");
          
          // Find the recordCheckIn function in the ABI
          const checkInFunction = CONTRACT_ABI.find(
            (item: any) => item.type === 'function' && item.name === 'recordCheckIn'
          );
          
          if (!checkInFunction) {
            console.error("[Blockchain] recordCheckIn function not found in ABI");
            continue;
          }
          
          const decoded = decodeFunctionData({
            abi: [checkInFunction],
            data: tx.input,
          });
          
          // Extract date string from function args (second parameter)
          dateString = decoded.args[1] as string;
        } catch (decodeError) {
          console.error("[Blockchain] Failed to decode transaction input:", decodeError);
          continue;
        }

        checkIns.push({
          fid: eventFid,
          dateString,
          wallet: decoded.args.wallet,
          timestamp: Number(decoded.args.timestamp),
          txHash: log.transactionHash,
        });

        console.log(`[Blockchain] Found check-in for FID ${eventFid} on ${dateString}`);
      } catch (error) {
        console.error("[Blockchain] Error decoding event:", error);
        continue;
      }
    }

    console.log(`[Blockchain] Found ${checkIns.length} check-ins for FID ${fid}`);
    return checkIns;
  } catch (error: any) {
    console.error("[Blockchain] Error scanning check-ins:", error);
    throw error;
  }
}
