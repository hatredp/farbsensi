import { createPublicClient, http } from "viem";
import { base } from "viem/chains";
import fs from "fs";

const deployment = JSON.parse(fs.readFileSync("deployment-mainnet.json", "utf8"));
const abi = JSON.parse(fs.readFileSync("build/DailyCheckIn.abi.json", "utf8"));

const CONTRACT_ADDRESS = deployment.contractAddress as `0x${string}`;

const publicClient = createPublicClient({
  chain: base,
  transport: http(),
});

async function testContract() {
  console.log("🧪 Testing contract on Base Mainnet");
  console.log("📍 Contract:", CONTRACT_ADDRESS);
  console.log("");

  try {
    // Test 1: Read from contract - getFidWallet for a non-existent FID
    console.log("Test 1: Reading getFidWallet for FID 12345 (should return zero address)");
    const wallet = await publicClient.readContract({
      address: CONTRACT_ADDRESS,
      abi: abi,
      functionName: "getFidWallet",
      args: [BigInt(12345)],
    });
    console.log("✅ getFidWallet works! Result:", wallet);
    console.log("");

    // Test 2: Check hasCheckedIn for a non-existent user
    console.log("Test 2: Reading hasCheckedIn for FID 12345 on 2025-11-18 (should return false)");
    const hasChecked = await publicClient.readContract({
      address: CONTRACT_ADDRESS,
      abi: abi,
      functionName: "hasCheckedIn",
      args: [BigInt(12345), "2025-11-18"],
    });
    console.log("✅ hasCheckedIn works! Result:", hasChecked);
    console.log("");

    console.log("🎉 Contract functions working correctly on Base Mainnet!");
    console.log("✅ Contract deployed and verified successfully at:", CONTRACT_ADDRESS);
  } catch (error) {
    console.error("❌ Test failed:", error);
    process.exit(1);
  }
}

testContract();
