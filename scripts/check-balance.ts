import { createPublicClient, http, formatEther } from 'viem';
import { privateKeyToAccount } from 'viem/accounts';
import { base, baseSepolia } from 'viem/chains';

async function checkBalance(network: 'mainnet' | 'testnet' = 'testnet') {
  const privateKey = process.env.DEPLOYER_PRIVATE_KEY;
  
  if (!privateKey) {
    console.error('❌ DEPLOYER_PRIVATE_KEY environment variable is required');
    return;
  }

  const chain = network === 'mainnet' ? base : baseSepolia;
  const account = privateKeyToAccount(privateKey as `0x${string}`);

  const publicClient = createPublicClient({
    chain,
    transport: http(),
  });

  console.log(`\n🔍 Checking balance on ${network === 'mainnet' ? 'Base Mainnet' : 'Base Sepolia'}`);
  console.log(`📬 Wallet address: ${account.address}`);

  try {
    const balance = await publicClient.getBalance({
      address: account.address,
    });

    const ethBalance = formatEther(balance);
    console.log(`💰 Balance: ${ethBalance} ETH`);

    if (balance === 0n) {
      console.log('\n⚠️  Wallet has no ETH!');
      if (network === 'testnet') {
        console.log('\n📝 To get testnet ETH:');
        console.log('1. Visit: https://www.alchemy.com/faucets/base-sepolia');
        console.log('2. Or visit: https://docs.base.org/docs/tools/network-faucets');
        console.log(`3. Request testnet ETH for address: ${account.address}`);
      } else {
        console.log('\n📝 You need to send ETH to this wallet address to deploy on mainnet');
      }
    } else {
      const minRequired = 0.001;
      if (parseFloat(ethBalance) < minRequired) {
        console.log(`\n⚠️  Balance might be too low for deployment (recommended: at least ${minRequired} ETH)`);
      } else {
        console.log('\n✅ Wallet has sufficient balance for deployment');
      }
    }
  } catch (error) {
    console.error('❌ Error checking balance:', error);
  }
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const network = (process.argv[2] as 'mainnet' | 'testnet') || 'testnet';
  checkBalance(network);
}

export { checkBalance };
