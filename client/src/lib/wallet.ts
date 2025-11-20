import sdk from "@farcaster/frame-sdk";
import { createWalletClient, createPublicClient, custom, http, type Hash } from "viem";
import { base } from "viem/chains";
import deploymentInfo from "../../../deployment-mainnet.json";
import contractABI from "../../../build/DailyCheckIn.abi.json";

export const CONTRACT_ADDRESS = deploymentInfo.contractAddress as `0x${string}`;

// Mock wallet for development/testing
const MOCK_WALLET_ADDRESS = "0x742d35Cc6634C0532925a3b844Bc9e7595f0bEb7" as `0x${string}`;
const MOCK_TX_HASH = "0x1234567890abcdef1234567890abcdef1234567890abcdef1234567890abcdef" as Hash;

function isSDKAvailable(): boolean {
  try {
    // Check if SDK and wallet provider are actually available and functional
    if (!sdk || !sdk.wallet || !sdk.wallet.ethProvider) {
      return false;
    }
    // Check if request method exists
    if (typeof sdk.wallet.ethProvider.request !== 'function') {
      return false;
    }
    return true;
  } catch (error) {
    console.warn("SDK availability check failed:", error);
    return false;
  }
}

export async function getEthereumProvider() {
  if (!isSDKAvailable()) {
    console.warn("SDK not available, using mock provider for development");
    return null;
  }
  
  try {
    const provider = await sdk.wallet.ethProvider.request({
      method: "eth_requestAccounts",
    });
    return provider;
  } catch (error) {
    console.error("Failed to get Ethereum provider:", error);
    throw new Error("Please connect your wallet in the Farcaster app");
  }
}

export async function getWalletAddress(): Promise<`0x${string}` | null> {
  if (!isSDKAvailable()) {
    console.warn("SDK not available, using mock wallet address for development");
    return MOCK_WALLET_ADDRESS;
  }
  
  try {
    const accounts = await sdk.wallet.ethProvider.request({
      method: "eth_requestAccounts",
    }) as string[];
    
    if (!accounts || accounts.length === 0) {
      return null;
    }
    
    return accounts[0] as `0x${string}`;
  } catch (error) {
    console.error("Failed to get wallet address:", error);
    return null;
  }
}

export async function createUserWalletClient() {
  if (!isSDKAvailable()) {
    throw new Error("Wallet client not available in development mode");
  }
  
  const walletClient = createWalletClient({
    chain: base,
    transport: custom(sdk.wallet.ethProvider),
  });

  return walletClient;
}

export function createPublicContractClient() {
  return createPublicClient({
    chain: base,
    transport: http(),
  });
}

export async function registerFidWithWallet(fid: number): Promise<Hash> {
  if (!isSDKAvailable()) {
    console.warn("SDK not available, using mock transaction for development");
    // Simulate delay
    await new Promise(resolve => setTimeout(resolve, 500));
    return MOCK_TX_HASH;
  }
  
  const walletClient = await createUserWalletClient();
  const address = await getWalletAddress();

  if (!address) {
    throw new Error("Wallet not connected");
  }

  const hash = await walletClient.writeContract({
    address: CONTRACT_ADDRESS,
    abi: contractABI,
    functionName: "registerSelf",
    args: [BigInt(fid)],
    account: address,
  });

  return hash;
}

export async function checkIfFidRegistered(fid: number): Promise<boolean> {
  if (!isSDKAvailable()) {
    console.warn("SDK not available, assuming FID is registered for development");
    return true;
  }
  
  const publicClient = createPublicContractClient();
  const currentWallet = await getWalletAddress();

  if (!currentWallet) {
    return false;
  }

  const registeredWallet = await publicClient.readContract({
    address: CONTRACT_ADDRESS,
    abi: contractABI,
    functionName: "getFidWallet",
    args: [BigInt(fid)],
  }) as `0x${string}`;

  // Check if FID is registered AND the registered wallet matches current wallet
  return registeredWallet.toLowerCase() === currentWallet.toLowerCase();
}

export async function recordCheckInTransaction(
  fid: number,
  checkInDate: string
): Promise<Hash> {
  if (!isSDKAvailable()) {
    console.warn("SDK not available, using mock transaction for development");
    // Simulate delay
    await new Promise(resolve => setTimeout(resolve, 1000));
    return MOCK_TX_HASH;
  }
  
  const walletClient = await createUserWalletClient();
  const address = await getWalletAddress();

  if (!address) {
    throw new Error("Wallet not connected");
  }

  const hash = await walletClient.writeContract({
    address: CONTRACT_ADDRESS,
    abi: contractABI,
    functionName: "recordCheckIn",
    args: [BigInt(fid), checkInDate],
    account: address,
  });

  return hash;
}

export async function waitForTransactionConfirmation(hash: Hash): Promise<boolean> {
  if (!isSDKAvailable()) {
    console.warn("SDK not available, mock transaction confirmed for development");
    // Simulate delay
    await new Promise(resolve => setTimeout(resolve, 500));
    return true;
  }
  
  const publicClient = createPublicContractClient();

  try {
    const receipt = await publicClient.waitForTransactionReceipt({
      hash,
      confirmations: 1,
    });

    return receipt.status === "success";
  } catch (error) {
    console.error("Transaction failed:", error);
    return false;
  }
}
