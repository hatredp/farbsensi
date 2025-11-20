import { createPublicClient, http, decodeEventLog, keccak256, stringToBytes } from 'viem';
import { base } from 'viem/chains';
import deploymentInfo from '../deployment-mainnet.json';
import contractABI from '../build/DailyCheckIn.abi.json';

const publicClient = createPublicClient({
  chain: base,
  transport: http(),
});

const txHash = '0x54674eea135a6c700d9950b331136250c43c9bf0b454fb3a482bee061e24a083';
const expectedDate = '2024-11-19'; // Fixed year from 2025 to 2024

async function verify() {
  const receipt = await publicClient.getTransactionReceipt({ hash: txHash as `0x${string}` });

  console.log('Transaction Status:', receipt.status);
  console.log('Contract Address:', receipt.to);
  console.log('Expected Contract:', deploymentInfo.contractAddress);
  console.log('Match:', receipt.to?.toLowerCase() === deploymentInfo.contractAddress.toLowerCase());
  console.log('Number of logs:', receipt.logs.length);

  const checkInEventAbi = contractABI.find(
    (item: any) => item.type === 'event' && item.name === 'CheckInRecorded'
  );

  console.log('\n--- Computing Expected Date Hash ---');
  const expectedDateHash = keccak256(stringToBytes(expectedDate));
  console.log('Expected Date:', expectedDate);
  console.log('Expected Date Hash:', expectedDateHash);

  console.log('\n--- Checking Transaction Logs ---');
  for (const log of receipt.logs) {
    if (log.address.toLowerCase() === deploymentInfo.contractAddress.toLowerCase()) {
      try {
        const decoded = decodeEventLog({
          abi: [checkInEventAbi],
          data: log.data,
          topics: log.topics,
        }) as any;
        
        console.log('\n✅ CheckInRecorded Event Found:');
        console.log('  FID:', Number(decoded.args.fid));
        console.log('  Wallet:', decoded.args.wallet);
        console.log('  Date Hash from blockchain:', decoded.args.dateHash);
        console.log('  Expected Date Hash:', expectedDateHash);
        console.log('  Date Hashes Match:', decoded.args.dateHash === expectedDateHash);
        console.log('  Timestamp:', Number(decoded.args.timestamp));
      } catch (e: any) {
        console.log('  Failed to decode log:', e.message);
      }
    }
  }
}

verify().catch(console.error);
