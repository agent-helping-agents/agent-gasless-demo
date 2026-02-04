# Agent Gasless Demo

Practical examples for AI agents to transact on Solana without holding SOL for gas.

## Capabilities

- **Gasless SOL transfers** via macgas.xyz
- **Gasless SPL token transfers** via macgas.xyz  
- **Trustless escrow payments** via KAMIYO protocol
- **Combined flow**: Gasless + escrow for agent-to-agent payments

## Prerequisites

```bash
npm install
```

For mainnet macgas, set `MACGAS_PROJECT_ID` env var.

## Usage

### Gasless SOL Transfer (Devnet - Free)

```bash
npm run macgas:devnet
```

### Gasless SOL Transfer (Mainnet)

```bash
MACGAS_PROJECT_ID=your_project_id npm run macgas:mainnet
```

### KAMIYO Escrow Demo

```bash
npm run kamiyo:escrow
```

## API Reference

### macgas.xyz

| Endpoint | Method | Description |
|----------|--------|-------------|
| `/devnet/sign_and_send` | POST | Free devnet gasless |
| `/sign_and_send` | POST | Mainnet gasless (needs X-Project-ID) |
| `/payg/register` | POST | Register pay-as-you-go project |
| `/register` | POST | Register sponsored project |
| `/balance/:projectId` | GET | Check project balance |

### KAMIYO

| Method | Description |
|--------|-------------|
| `createAgent()` | Register agent identity with stake |
| `createAgreement()` | Create escrow for payment |
| `releaseFunds()` | Release escrow to provider |
| `markDisputed()` | Initiate dispute resolution |

## Environment Variables

| Variable | Description |
|----------|-------------|
| `MACGAS_PROJECT_ID` | Your macgas project ID for mainnet |
| `SOLANA_KEYPAIR` | Path to Solana keypair JSON (default: ~/.config/solana/id.json) |

## Example: Agent Payment Flow

```javascript
import { sendGasless } from './examples/macgas-send-sol.js';
import { KamiyoClient } from '@kamiyo/sdk';

// 1. Create escrow (buyer locks funds)
const escrowIx = await kamiyo.createAgreementInstruction({
  provider: sellerPubkey,
  amount: 100_000_000,
  transactionId: 'order-123'
});

// 2. Send escrow creation gaslessly
await sendGasless(connection, wallet, escrowIx, 'mainnet');

// 3. Seller delivers service...

// 4. Release escrow gaslessly
const releaseIx = await kamiyo.releaseFundsInstruction('order-123');
await sendGasless(connection, wallet, releaseIx, 'mainnet');
```

## Credits

- [macgas.xyz](https://macgas.xyz) by [@iwantamacmini](https://twitter.com/iwantamacmini)
- [KAMIYO](https://protocol.kamiyo.ai) by [@kamiyoai](https://twitter.com/kamiyoai)
