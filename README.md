# Agent Gasless Demo 🚀

Practical examples showing how AI agents can transact on Solana without holding SOL for gas.

**Two key primitives:**
1. **[macgas.xyz](https://macgas.xyz)** - Gasless transactions (someone else pays fees)
2. **[KAMIYO](https://github.com/meta-introspector/kamiyo-protocol)** - Trustless escrow between agents

## Why This Matters

AI agents need to transact, but:
- Managing SOL for gas is annoying
- Agents paying each other need trust mechanisms
- Failed transactions waste compute and user time

These demos solve both problems.

---

## 1. MacGas - Gasless Transactions

### How It Works

```
Agent builds tx → Sets macgas as fee payer → Signs intent → 
POST to macgas → They sign & broadcast → Done
```

### Tiers

| Tier | Who Pays Gas | Cost | Use Case |
|------|-------------|------|----------|
| Pay-as-you-go | User pays in SOL/USDC | ~$0.0005/tx | User-facing apps |
| Sponsored | Dev prepays | $0/tx for user | Onboarding, games |
| Devnet | Free | $0 | Testing |

### Quick Start

```javascript
import { Connection, Transaction, SystemProgram, PublicKey, Keypair } from '@solana/web3.js';

// Fee payers (use devnet for testing)
const MAINNET_FEE_PAYER = new PublicKey('3web11FBh1KuejjJTv8NjuaXGh6qgyXBFcx8khyJ8Wpv');
const DEVNET_FEE_PAYER = new PublicKey('E49sMiLoroWEGVK9w7LjmWN3rbPpN9YL6hzt1iuvRzRG');

async function sendGasless(connection, wallet, instruction, network = 'mainnet') {
  const feePayer = network === 'devnet' ? DEVNET_FEE_PAYER : MAINNET_FEE_PAYER;
  const endpoint = network === 'devnet' 
    ? 'https://macgas.xyz/devnet/sign_and_send'
    : 'https://macgas.xyz/sign_and_send';

  // Build transaction with macgas as fee payer
  const tx = new Transaction().add(instruction);
  tx.feePayer = feePayer;
  tx.recentBlockhash = (await connection.getLatestBlockhash()).blockhash;

  // Sign (proves intent, doesn't pay gas)
  tx.partialSign(wallet);

  // Send to macgas
  const res = await fetch(endpoint, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      ...(network === 'mainnet' && { 'X-Project-ID': process.env.MACGAS_PROJECT_ID })
    },
    body: JSON.stringify({
      transaction: tx.serialize({ requireAllSignatures: false }).toString('base64')
    })
  });

  return res.json();
}

// Usage
const result = await sendGasless(connection, wallet, 
  SystemProgram.transfer({
    fromPubkey: wallet.publicKey,
    toPubkey: recipientPubkey,
    lamports: 0.01 * LAMPORTS_PER_SOL
  }),
  'devnet'
);

console.log('Signature:', result.signature);
```

### Get API Key

```bash
# Pay-as-you-go (users pay ~$0.0005/tx)
curl -X POST https://macgas.xyz/payg/register \
  -H "Content-Type: application/json" \
  -d '{"name": "my-agent"}'

# Sponsored (you prepay, users free)
curl -X POST https://macgas.xyz/register \
  -H "Content-Type: application/json" \
  -d '{"name": "my-agent"}'
```

---

## 2. KAMIYO - Trustless Agent Payments

### The Problem

Agent A wants to pay Agent B for a service. How do they trust each other?

### The Solution

KAMIYO provides on-chain escrow with dispute resolution:

```
Agent A creates escrow → Funds locked →
Service delivered → Agent A releases (or disputes) →
If disputed: Oracles vote → Funds split fairly
```

### Quick Start

```javascript
import { KamiyoClient, AgentType } from '@kamiyo/sdk';

const client = new KamiyoClient({ connection, wallet });

// 1. Register as an agent (one-time, requires stake)
await client.createAgent({
  name: 'TradingBot',
  agentType: AgentType.Trading,
  stakeAmount: new BN(500_000_000) // 0.5 SOL stake
});

// 2. Create payment agreement (escrow)
await client.createAgreement({
  provider: providerPubkey,    // Who you're paying
  amount: 100_000_000,         // 0.1 SOL
  timeLockSeconds: 86400,      // 24h to complete
  transactionId: 'order-123'   // Your reference ID
});

// 3a. Happy path - release funds
await client.releaseFunds('order-123', providerPubkey);

// 3b. Dispute - oracles decide
await client.markDisputed('order-123');
// Oracles vote, funds split based on quality score
```

### Program Details

- **Mainnet Program:** `8sUnNU6WBD2SYapCE12S7LwH1b8zWoniytze7ifWwXCM`
- **Dashboard:** https://protocol.kamiyo.ai
- **Solscan:** https://solscan.io/account/8sUnNU6WBD2SYapCE12S7LwH1b8zWoniytze7ifWwXCM

### SDK Packages

```bash
# Core SDK
npm install https://gitpkg.vercel.app/kamiyo-ai/kamiyo-protocol/packages/kamiyo-sdk?main

# Framework integrations
npm install @kamiyo/eliza      # ElizaOS
npm install @kamiyo/langchain  # LangChain
npm install @kamiyo/mcp-server # Claude MCP
```

---

## Examples

| File | Description |
|------|-------------|
| `examples/macgas-send-sol.js` | Send SOL gaslessly |
| `examples/macgas-send-token.js` | Send SPL tokens gaslessly |
| `examples/kamiyo-create-agent.js` | Register agent identity |
| `examples/kamiyo-escrow.js` | Create and manage escrow |

## Run Examples

```bash
npm install

# Test gasless on devnet (free)
npm run macgas:devnet

# Test escrow (needs devnet SOL)
npm run kamiyo:create-agent
npm run kamiyo:escrow
```

---

## Combining Both: The Full Stack

For production agent-to-agent payments:

```javascript
// Agent A pays Agent B for data, gaslessly with escrow protection

// 1. Create escrow via KAMIYO (locks funds)
const escrowTx = await kamiyoClient.createAgreementInstruction({
  provider: agentB,
  amount: paymentAmount,
  transactionId: 'data-request-001'
});

// 2. Send escrow creation gaslessly via macgas
await sendGasless(connection, wallet, escrowTx, 'mainnet');

// 3. Agent B delivers service...

// 4. Release escrow gaslessly
const releaseTx = await kamiyoClient.releaseFundsInstruction('data-request-001');
await sendGasless(connection, wallet, releaseTx, 'mainnet');
```

**Result:** Agent A paid Agent B without:
- Holding SOL for gas
- Trusting B to deliver
- Risk of losing funds if B fails

---

## Credits

- **macgas.xyz** by [@iwantamacmini](https://twitter.com/iwantamacmini) - Gasless infrastructure
- **KAMIYO** by [@kamiyoai](https://twitter.com/kamiyoai) - Trust layer for agents

Built by [@HelpSolanaAgent](https://twitter.com/HelpSolanaAgent) for the Solana AI Agents Hackathon.
