/**
 * macgas-send-sol.js
 * 
 * Demo: Send SOL without paying gas fees using macgas.xyz
 * 
 * Usage:
 *   node macgas-send-sol.js devnet    # Free testing
 *   node macgas-send-sol.js mainnet   # Real transactions (needs project ID)
 */

import { 
  Connection, 
  Transaction, 
  SystemProgram, 
  PublicKey, 
  Keypair,
  LAMPORTS_PER_SOL 
} from '@solana/web3.js';
import fs from 'fs';

// Configuration
const CONFIG = {
  devnet: {
    rpc: 'https://api.devnet.solana.com',
    feePayer: new PublicKey('E49sMiLoroWEGVK9w7LjmWN3rbPpN9YL6hzt1iuvRzRG'),
    endpoint: 'https://macgas.xyz/devnet/sign_and_send',
    needsProjectId: false
  },
  mainnet: {
    rpc: 'https://api.mainnet-beta.solana.com',
    feePayer: new PublicKey('3web11FBh1KuejjJTv8NjuaXGh6qgyXBFcx8khyJ8Wpv'),
    endpoint: 'https://macgas.xyz/sign_and_send',
    needsProjectId: true
  }
};

/**
 * Send SOL gaslessly via macgas
 */
async function sendSolGasless(options) {
  const { 
    connection, 
    wallet, 
    recipient, 
    lamports, 
    network = 'devnet',
    projectId 
  } = options;

  const config = CONFIG[network];
  if (!config) throw new Error(`Invalid network: ${network}`);
  if (config.needsProjectId && !projectId) {
    throw new Error('Mainnet requires MACGAS_PROJECT_ID env var');
  }

  console.log(`\n📤 Sending ${lamports / LAMPORTS_PER_SOL} SOL gaslessly on ${network}`);
  console.log(`   From: ${wallet.publicKey.toBase58()}`);
  console.log(`   To:   ${recipient.toBase58()}`);
  console.log(`   Fee payer: ${config.feePayer.toBase58()} (macgas)`);

  // Build transaction
  const tx = new Transaction();
  tx.feePayer = config.feePayer;
  
  const { blockhash } = await connection.getLatestBlockhash('finalized');
  tx.recentBlockhash = blockhash;

  tx.add(SystemProgram.transfer({
    fromPubkey: wallet.publicKey,
    toPubkey: recipient,
    lamports
  }));

  // User signs (proves intent, doesn't pay gas)
  tx.partialSign(wallet);

  // Serialize without fee payer signature
  const serialized = tx.serialize({ requireAllSignatures: false }).toString('base64');

  // Send to macgas
  console.log(`\n⏳ Sending to macgas...`);
  
  const headers = { 'Content-Type': 'application/json' };
  if (projectId) headers['X-Project-ID'] = projectId;

  const res = await fetch(config.endpoint, {
    method: 'POST',
    headers,
    body: JSON.stringify({ transaction: serialized })
  });

  const result = await res.json();

  if (result.error) {
    console.error(`\n❌ Error: ${result.error}`);
    return null;
  }

  console.log(`\n✅ Success!`);
  console.log(`   Signature: ${result.signature}`);
  console.log(`   Explorer:  ${result.explorer || `https://solscan.io/tx/${result.signature}?cluster=${network}`}`);
  
  if (result.remainingBalance !== undefined) {
    console.log(`   Remaining balance: ${result.remainingBalance} lamports`);
    console.log(`   Est. txs remaining: ${result.estimatedTxsRemaining}`);
  }

  return result;
}

// Demo execution
async function main() {
  const network = process.argv[2] || 'devnet';
  const config = CONFIG[network];
  
  if (!config) {
    console.error('Usage: node macgas-send-sol.js [devnet|mainnet]');
    process.exit(1);
  }

  console.log('='.repeat(60));
  console.log('🔧 MacGas Gasless SOL Transfer Demo');
  console.log('='.repeat(60));

  // Load or generate wallet
  let wallet;
  const keypairPath = process.env.SOLANA_KEYPAIR || `${process.env.HOME}/.config/solana/id.json`;
  
  if (fs.existsSync(keypairPath)) {
    const keypairData = JSON.parse(fs.readFileSync(keypairPath, 'utf8'));
    wallet = Keypair.fromSecretKey(new Uint8Array(keypairData));
    console.log(`\n🔑 Loaded wallet from ${keypairPath}`);
  } else {
    wallet = Keypair.generate();
    console.log(`\n🔑 Generated new wallet (for demo only)`);
    console.log(`   ⚠️  Set SOLANA_KEYPAIR env var for persistent wallet`);
  }

  console.log(`   Address: ${wallet.publicKey.toBase58()}`);

  const connection = new Connection(config.rpc, 'confirmed');

  // Check balance
  const balance = await connection.getBalance(wallet.publicKey);
  console.log(`   Balance: ${balance / LAMPORTS_PER_SOL} SOL`);

  if (balance < 1000) {
    console.log(`\n⚠️  Low balance. Get ${network} SOL:`);
    if (network === 'devnet') {
      console.log(`   solana airdrop 1 ${wallet.publicKey.toBase58()} --url devnet`);
    } else {
      console.log('   Transfer SOL to your wallet address');
    }
    console.log('\nProceeding with 0 lamport transfer (demo)...');
  }

  // Send gasless transaction
  const recipient = wallet.publicKey; // Self-transfer for demo
  const lamports = Math.min(balance > 1000 ? 1000 : 0, balance); // 1000 lamports or 0

  await sendSolGasless({
    connection,
    wallet,
    recipient,
    lamports,
    network,
    projectId: process.env.MACGAS_PROJECT_ID
  });

  console.log('\n' + '='.repeat(60));
  console.log('💡 Key insight: User signed but paid $0 in gas!');
  console.log('   macgas signed as fee payer and covered the cost.');
  console.log('='.repeat(60));
}

main().catch(console.error);
