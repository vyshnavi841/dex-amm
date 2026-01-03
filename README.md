# DEX AMM Project

## Overview

This project implements a **simplified Decentralized Exchange (DEX)** using an **Automated Market Maker (AMM)** model similar to Uniswap V2.  
The DEX allows users to provide liquidity, remove liquidity, and swap between two ERC-20 tokens without relying on order books or centralized intermediaries.

The system demonstrates how modern DeFi protocols achieve decentralized price discovery using the **constant product formula (x · y = k)** while distributing trading fees to liquidity providers.

---

## Features

- Initial and subsequent liquidity provision  
- Liquidity removal with proportional share calculation  
- Token swaps using constant product AMM formula  
- 0.3% trading fee retained in the pool  
- Implicit LP token accounting via liquidity mapping  
- Deterministic reserve tracking (no `balanceOf` shortcuts)  
- Full test coverage with edge-case handling  

---

## Architecture

### Contract Structure

- **DEX.sol**
  - Core AMM logic
  - Manages liquidity pools, swaps, fees, and reserves
  - Tracks LP ownership internally
- **MockERC20.sol**
  - Simple ERC-20 token for testing
  - Supports minting for test scenarios

### Design Decisions

- Explicit reserve tracking (`reserveA`, `reserveB`) is used instead of relying on token balances to avoid state inconsistencies.
- LP tokens are not implemented as a separate ERC-20 contract; instead, liquidity ownership is tracked using a mapping.
- Fees are accumulated implicitly by keeping them inside the pool, increasing the value of LP shares.

---

## Mathematical Implementation

### Constant Product Formula

The pool follows the invariant:

x · y = k


Where:
- `x` = reserve of token A  
- `y` = reserve of token B  
- `k` = constant that should not decrease  

After each swap, `k` slightly increases due to fee retention.

---

### Fee Calculation (0.3%)

For swaps, the effective input amount is reduced by 0.3%:

amountInWithFee = amountIn × 997
numerator = amountInWithFee × reserveOut
denominator = (reserveIn × 1000) + amountInWithFee
amountOut = numerator / denominator


This ensures:
- Traders pay a 0.3% fee  
- Fees remain in the pool  
- Liquidity providers benefit proportionally  

---

### LP Token Minting

#### Initial Liquidity (First Provider)

liquidityMinted = sqrt(amountA × amountB)


- The first provider sets the initial price ratio.

#### Subsequent Liquidity Providers

Liquidity must match the existing reserve ratio:

amountBRequired = (amountA × reserveB) / reserveA
liquidityMinted = (amountA × totalLiquidity) / reserveA

---

### Liquidity Removal

Liquidity is withdrawn proportionally:

amountA = (liquidityBurned × reserveA) / totalLiquidity
amountB = (liquidityBurned × reserveB) / totalLiquidity

---

## Setup Instructions

### Prerequisites

- Node.js (Docker uses Node 18)
- Docker & Docker Compose
- Git

---

### Installation (Docker – Recommended)

```bash
git clone <your-repo-url>
cd dex-amm

docker-compose up -d
docker-compose exec app npm run compile
docker-compose exec app npm test
docker-compose exec app npm run coverage

Stop Docker:

docker-compose down

Running Locally (Without Docker)
npm install
npm run compile
npm test
npm run coverage

Stop Docker:

docker-compose down

Running Locally (Without Docker)
npm install
npm run compile
npm test
npm run coverage

Known Limitations

Supports only a single token pair

No slippage protection (minAmountOut) implemented

No deadline mechanism for transactions

No flash swap functionality

LP tokens are not transferable (tracked internally)

Security Considerations

Solidity 0.8.x overflow/underflow protection

Explicit input validation (zero checks, balance checks)

Deterministic reserve updates

No external price oracles (AMM-only pricing)

Designed for educational purposes, not production deployment

###Conclusion

This project demonstrates a complete AMM-based DEX with correct mathematical modeling, fee handling, and liquidity accounting.
The implementation prioritizes correctness, transparency, and test coverage, closely reflecting real-world DeFi protocol mechanics.

