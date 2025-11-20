# Smart Contract Deployment Guide

## Status: Smart Contract Ready to Deploy ✅

Smart contract DailyCheckIn.sol telah dikompilasi dan siap untuk di-deploy ke Base network.

### Contract Details
- **Contract Name**: DailyCheckIn
- **Compiler**: Solidity 0.8.20 with optimizer (200 runs)
- **Features**:
  - Record daily check-ins with FID and username
  - Prevent duplicate check-ins for same date
  - Event logging for all check-ins
  - Query functions for check-in data

### Deployer Wallet
- **Address**: `0x2a13d26a3EFF803909342D656d73e1Dd07987459`
- **Current Balance**: 0 ETH on Base Sepolia

## Next Steps

### 1. Get Testnet ETH (Required untuk deploy ke testnet)

Pilih salah satu faucet berikut untuk mendapatkan free testnet ETH:

#### Recommended Faucets (No Requirements):
- **Alchemy Faucet**: https://www.alchemy.com/faucets/base-sepolia
  - Amount: Varies
  - Frequency: Every 24 hours
  
- **Chainlink Faucet**: https://faucets.chain.link/base-sepolia
  - Amount: Varies
  - Frequency: Every 24 hours

- **Coinbase Developer Platform**: https://docs.base.org/docs/tools/network-faucets
  - Official Base faucet

- **Ponzifun** (No captcha, no signup): https://ponzifun.com
  - Amount: 1 ETH
  - Frequency: Every 48 hours

#### Steps:
1. Kunjungi salah satu faucet di atas
2. Paste wallet address: `0x2a13d26a3EFF803909342D656d73e1Dd07987459`
3. Request testnet ETH
4. Wait 1-10 minutes for tokens to arrive

### 2. Verify Balance

Setelah mendapatkan testnet ETH, jalankan:

```bash
tsx scripts/check-balance.ts testnet
```

### 3. Deploy to Base Sepolia (Testnet)

```bash
tsx scripts/deploy.ts testnet
```

Ini akan:
- Deploy contract ke Base Sepolia testnet
- Menyimpan contract address ke `deployment-testnet.json`
- Menampilkan transaction hash dan gas yang digunakan

### 4. Deploy to Base Mainnet (Production)

**⚠️ PERINGATAN**: Mainnet deployment membutuhkan real ETH dan biaya gas!

Pastikan wallet memiliki ETH di Base Mainnet, kemudian jalankan:

```bash
tsx scripts/deploy.ts mainnet
```

## Available Scripts

- `tsx scripts/compile.ts` - Compile smart contract
- `tsx scripts/check-balance.ts [testnet|mainnet]` - Check wallet balance
- `tsx scripts/deploy.ts [testnet|mainnet]` - Deploy to Base network

## After Deployment

Setelah deployment berhasil:
1. Contract address akan tersimpan di `deployment-testnet.json` atau `deployment-mainnet.json`
2. Backend akan diupdate untuk menggunakan contract address yang sebenarnya
3. Mock blockchain integration akan diganti dengan real viem integration

## Network Information

### Base Sepolia (Testnet)
- Chain ID: 84532
- RPC: https://sepolia.base.org
- Explorer: https://base-sepolia.blockscout.com

### Base Mainnet (Production)
- Chain ID: 8453
- RPC: https://mainnet.base.org
- Explorer: https://basescan.org
