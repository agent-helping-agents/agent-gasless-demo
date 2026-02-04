/**
 * kamiyo-escrow.js
 * 
 * Demo: Create trustless payment escrow between AI agents using KAMIYO
 * 
 * This example shows:
 * 1. How to create an escrow agreement
 * 2. How to release funds on success
 * 3. How disputes work (conceptually)
 * 
 * Note: This uses direct instruction building since we're not installing the full SDK.
 * In production, use @kamiyo/sdk for cleaner code.
 */

import { 
  Connection, 
  Transaction, 
  PublicKey, 
  Keypair,
  SystemProgram,
  LAMPORTS_PER_SOL 
} from '@solana/web3.js';
import fs from 'fs';
import crypto from 'crypto';

// KAMIYO Program ID (mainnet)
const KAMIYO_PROGRAM_ID = new PublicKey('8sUnNU6WBD2SYapCE12S7LwH1b8zWoniytze7ifWwXCM');

// PDA derivation helpers
function getAgentPDA(owner) {
  return PublicKey.findProgramAddressSync(
    [Buffer.from('agent'), owner.toBuffer()],
    KAMIYO_PROGRAM_ID
  );
}

function getAgreementPDA(agent, transactionId) {
  return PublicKey.findProgramAddressSync(
    [Buffer.from('escrow'), agent.toBuffer(), Buffer.from(transactionId)],
    KAMIYO_PROGRAM_ID
  );
}

/**
 * Check if an agent identity exists
 */
async function checkAgentExists(connection, ownerPubkey) {
  const [agentPDA] = getAgentPDA(ownerPubkey);
  const accountInfo = await connection.getAccountInfo(agentPDA);
  return {
    exists: accountInfo !== null,
    pda: agentPDA,
    data: accountInfo
  };
}

/**
 * Fetch escrow agreement details
 */
async function getAgreement(connection, agentPubkey, transactionId) {
  const [agreementPDA] = getAgreementPDA(agentPubkey, transactionId);
  const accountInfo = await connection.getAccountInfo(agreementPDA);
  
  if (!accountInfo) return null;
  
  // Basic deserialization (in production, use Anchor IDL)
  return {
    pda: agreementPDA,
    exists: true,
    // Full deserialization would go here
  };
}

/**
 * Demo: Explain the escrow flow
 */
async function demonstrateEscrowFlow() {
  console.log('='.repeat(60));
  console.log('🔐 KAMIYO Escrow Flow Demo');
  console.log('='.repeat(60));

  console.log(`
┌─────────────────────────────────────────────────────────────┐
│                    KAMIYO Escrow Flow                       │
└─────────────────────────────────────────────────────────────┘

  Agent A (Buyer)                           Agent B (Seller)
       │                                          │
       │  1. createAgreement()                    │
       ├────────────────────────────────────────► │
       │     (Funds locked in escrow PDA)         │
       │                                          │
       │  2. Service/Data Delivered               │
       │ ◄────────────────────────────────────────┤
       │                                          │
       ├─── 3a. releaseFunds() ─────────────────► │  ✅ Happy path
       │        (100% to seller)                  │
       │                                          │
       └─── 3b. markDisputed() ───┐               │  ⚠️ Dispute path
                                  ▼
                         ┌──────────────┐
                         │   Oracles    │
                         │ (3-5 voters) │
                         └──────┬───────┘
                                │
                         ┌──────▼───────┐
                         │  Settlement  │
                         │   0-100%     │
                         └──────────────┘

  Dispute Resolution:
  ├── Score 80-100%: Seller gets 100%
  ├── Score 65-79%:  Seller gets 65%, Buyer gets 35%  
  ├── Score 50-64%:  Seller gets 25%, Buyer gets 75%
  └── Score 0-49%:   Buyer gets 100% refund
`);
}

/**
 * Demo: Show how to use KAMIYO SDK
 */
function showSDKUsage() {
  console.log(`
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
📦 Using the KAMIYO SDK
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

Install:
  npm install https://gitpkg.vercel.app/kamiyo-ai/kamiyo-protocol/packages/kamiyo-sdk?main

Code:
  import { KamiyoClient, AgentType } from '@kamiyo/sdk';
  
  const client = new KamiyoClient({ connection, wallet });
  
  // 1. Register as an agent (one-time)
  await client.createAgent({
    name: 'MyTradingBot',
    agentType: AgentType.Trading,
    stakeAmount: new BN(500_000_000)  // 0.5 SOL collateral
  });
  
  // 2. Create escrow for a service
  await client.createAgreement({
    provider: sellerPublicKey,
    amount: 100_000_000,             // 0.1 SOL
    timeLockSeconds: 86400,          // 24 hours
    transactionId: 'order-' + Date.now()
  });
  
  // 3a. Release on success
  await client.releaseFunds(transactionId, sellerPublicKey);
  
  // 3b. OR dispute if unhappy
  await client.markDisputed(transactionId);

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
`);
}

/**
 * Check on-chain state
 */
async function checkOnChainState() {
  console.log('\n📡 Checking KAMIYO on-chain state...\n');
  
  const connection = new Connection('https://api.mainnet-beta.solana.com', 'confirmed');
  
  // Check program exists
  const programInfo = await connection.getAccountInfo(KAMIYO_PROGRAM_ID);
  console.log(`Program ${KAMIYO_PROGRAM_ID.toBase58().slice(0, 8)}...`);
  console.log(`  ├── Exists: ${programInfo !== null}`);
  console.log(`  ├── Executable: ${programInfo?.executable}`);
  console.log(`  └── Size: ${programInfo?.data.length} bytes`);
  
  // Load wallet if available
  const keypairPath = process.env.SOLANA_KEYPAIR || `${process.env.HOME}/.config/solana/id.json`;
  
  if (fs.existsSync(keypairPath)) {
    const keypairData = JSON.parse(fs.readFileSync(keypairPath, 'utf8'));
    const wallet = Keypair.fromSecretKey(new Uint8Array(keypairData));
    
    console.log(`\nWallet: ${wallet.publicKey.toBase58().slice(0, 8)}...`);
    
    const agent = await checkAgentExists(connection, wallet.publicKey);
    console.log(`  └── Agent PDA: ${agent.exists ? 'Registered ✅' : 'Not registered'}`);
    
    if (agent.exists) {
      console.log(`       Address: ${agent.pda.toBase58()}`);
    }
  }
}

/**
 * Demo combining macgas + KAMIYO
 */
function showCombinedUsage() {
  console.log(`
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
🚀 Combining MacGas + KAMIYO: Gasless Trustless Payments
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

The ultimate agent payment flow:
  ✓ No gas needed (macgas pays)
  ✓ Funds protected (KAMIYO escrow)
  ✓ Disputes resolved fairly (oracle voting)

Code:
  // Create escrow instruction
  const escrowIx = await kamiyoClient.createAgreementInstruction({
    provider: sellerAgent,
    amount: paymentAmount,
    transactionId: 'deal-001'
  });
  
  // Wrap in gasless transaction
  const tx = new Transaction().add(escrowIx);
  tx.feePayer = MACGAS_FEE_PAYER;
  tx.recentBlockhash = (await connection.getLatestBlockhash()).blockhash;
  tx.partialSign(buyerWallet);
  
  // Send via macgas (buyer pays $0 gas)
  const result = await fetch('https://macgas.xyz/sign_and_send', {
    method: 'POST',
    headers: { 
      'Content-Type': 'application/json',
      'X-Project-ID': projectId 
    },
    body: JSON.stringify({ 
      transaction: tx.serialize({ requireAllSignatures: false }).toString('base64')
    })
  });
  
  // Escrow created, funds locked, $0 gas paid! 🎉

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
`);
}

// Main
async function main() {
  await demonstrateEscrowFlow();
  showSDKUsage();
  await checkOnChainState();
  showCombinedUsage();
  
  console.log('\n' + '='.repeat(60));
  console.log('📚 Resources');
  console.log('='.repeat(60));
  console.log('KAMIYO Dashboard: https://protocol.kamiyo.ai');
  console.log('KAMIYO GitHub:    https://github.com/meta-introspector/kamiyo-protocol');
  console.log('KAMIYO Solscan:   https://solscan.io/account/' + KAMIYO_PROGRAM_ID.toBase58());
  console.log('MacGas:           https://macgas.xyz');
  console.log('='.repeat(60));
}

main().catch(console.error);
