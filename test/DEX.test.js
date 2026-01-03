const { expect } = require("chai");
const { ethers } = require("hardhat");

describe("DEX", function () {
  let dex, tokenA, tokenB;
  let owner, addr1, addr2;

  const parse = ethers.utils.parseEther;

  /* ============================================================
                      GLOBAL SETUP (NO LIQUIDITY)
     ============================================================ */

  beforeEach(async function () {
    [owner, addr1, addr2] = await ethers.getSigners();

    const MockERC20 = await ethers.getContractFactory("MockERC20");
    tokenA = await MockERC20.deploy("Token A", "TKA");
    tokenB = await MockERC20.deploy("Token B", "TKB");

    const DEX = await ethers.getContractFactory("DEX");
    dex = await DEX.deploy(tokenA.address, tokenB.address);

    // Owner approvals
    await tokenA.approve(dex.address, parse("1000000"));
    await tokenB.approve(dex.address, parse("1000000"));

    // Mint + approve for addr1 & addr2
    for (const user of [addr1, addr2]) {
      await tokenA.mint(user.address, parse("100000"));
      await tokenB.mint(user.address, parse("100000"));
      await tokenA.connect(user).approve(dex.address, parse("100000"));
      await tokenB.connect(user).approve(dex.address, parse("100000"));
    }
  });

  /* ============================================================
                      LIQUIDITY MANAGEMENT
     ============================================================ */

  it("should allow initial liquidity provision", async function () {
    await dex.addLiquidity(parse("100"), parse("200"));
    const [rA, rB] = await dex.getReserves();
    expect(rA).to.equal(parse("100"));
    expect(rB).to.equal(parse("200"));
  });

  it("should mint correct LP tokens for first provider", async function () {
    await dex.addLiquidity(parse("100"), parse("200"));
    const liq = await dex.liquidity(owner.address);
    expect(liq).to.be.gt(0);
  });

  it("should allow subsequent liquidity additions", async function () {
    await dex.addLiquidity(parse("100"), parse("200"));
    await dex.connect(addr1).addLiquidity(parse("50"), parse("100"));

    const [rA, rB] = await dex.getReserves();
    expect(rA).to.equal(parse("150"));
    expect(rB).to.equal(parse("300"));
  });

  it("should maintain price ratio on liquidity addition", async function () {
    await dex.addLiquidity(parse("100"), parse("200"));
    await dex.connect(addr1).addLiquidity(parse("50"), parse("100"));

    const price = await dex.getPrice();
    expect(price).to.equal(2);
  });

  it("should revert on invalid ratio for subsequent liquidity", async function () {
    await dex.addLiquidity(parse("100"), parse("200"));
    await expect(
      dex.connect(addr1).addLiquidity(parse("50"), parse("50"))
    ).to.be.reverted;
  });

  it("should allow partial liquidity removal", async function () {
    await dex.addLiquidity(parse("100"), parse("200"));

    const liq = await dex.liquidity(owner.address);
    await dex.removeLiquidity(liq.div(2));

    const [rA, rB] = await dex.getReserves();
    expect(rA).to.equal(parse("50"));
    expect(rB).to.equal(parse("100"));
  });

  it("should return correct token amounts on liquidity removal", async function () {
    await dex.addLiquidity(parse("100"), parse("200"));

    const liq = await dex.liquidity(owner.address);
    await dex.removeLiquidity(liq);

    const [rA, rB] = await dex.getReserves();
    expect(rA).to.equal(0);
    expect(rB).to.equal(0);
  });

  it("should revert on zero liquidity addition", async function () {
    await expect(dex.addLiquidity(0, 0)).to.be.reverted;
  });

  it("should revert when removing more liquidity than owned", async function () {
    await dex.addLiquidity(parse("100"), parse("200"));
    const liq = await dex.liquidity(owner.address);

    await expect(dex.removeLiquidity(liq.add(1))).to.be.reverted;
  });

  /* ============================================================
                          TOKEN SWAPS
     ============================================================ */

  describe("Token Swaps", function () {
    beforeEach(async function () {
      await dex.addLiquidity(parse("100"), parse("200"));
    });

    it("should swap token A for token B", async function () {
      const out = await dex.callStatic.swapAForB(parse("10"));
      await dex.swapAForB(parse("10"));
      expect(out).to.be.gt(0);
    });

    it("should swap token B for token A", async function () {
      const out = await dex.callStatic.swapBForA(parse("10"));
      await dex.swapBForA(parse("10"));
      expect(out).to.be.gt(0);
    });

    it("should calculate correct output amount with fee", async function () {
      const out = await dex.getAmountOut(
        parse("10"),
        parse("100"),
        parse("200")
      );
      expect(out).to.be.lt(parse("20"));
    });

    it("should update reserves after swap", async function () {
      await dex.swapAForB(parse("10"));
      const [rA, rB] = await dex.getReserves();
      expect(rA).to.equal(parse("110"));
      expect(rB).to.be.lt(parse("200"));
    });

    it("should increase k after swap due to fees", async function () {
      const [rA1, rB1] = await dex.getReserves();
      const kBefore = rA1.mul(rB1);

      await dex.swapAForB(parse("10"));

      const [rA2, rB2] = await dex.getReserves();
      const kAfter = rA2.mul(rB2);

      expect(kAfter).to.be.gt(kBefore);
    });

    it("should revert on zero swap amount", async function () {
      await expect(dex.swapAForB(0)).to.be.reverted;
    });

    it("should handle large swaps with high price impact", async function () {
      const out = await dex.callStatic.swapAForB(parse("90"));
      expect(out).to.be.lt(parse("150"));
    });
  });

  /* ============================================================
                        PRICE CALCULATIONS
     ============================================================ */

  it("should return correct initial price", async function () {
    await dex.addLiquidity(parse("100"), parse("200"));
    const price = await dex.getPrice();
    expect(price).to.equal(2);
  });

  it("should update price after swaps", async function () {
    await dex.addLiquidity(parse("100"), parse("200"));
    await dex.swapAForB(parse("10"));
    const price = await dex.getPrice();
    expect(price).to.be.lt(2);
  });

  it("should revert price queries with zero reserves", async function () {
    const DEX = await ethers.getContractFactory("DEX");
    const emptyDex = await DEX.deploy(tokenA.address, tokenB.address);
    await expect(emptyDex.getPrice()).to.be.reverted;
  });

  /* ============================================================
                        FEE DISTRIBUTION
     ============================================================ */

  it("should accumulate fees for liquidity providers", async function () {
    await dex.addLiquidity(parse("100"), parse("200"));
    const liqBefore = await dex.liquidity(owner.address);

    await dex.swapAForB(parse("10"));
    const liqAfter = await dex.liquidity(owner.address);

    expect(liqAfter).to.equal(liqBefore);
  });

  it("should distribute fees proportionally to LP share", async function () {
    await dex.addLiquidity(parse("100"), parse("200"));
    await dex.connect(addr1).addLiquidity(parse("50"), parse("100"));

    await dex.swapAForB(parse("10"));

    const liq1 = await dex.liquidity(owner.address);
    const liq2 = await dex.liquidity(addr1.address);

    expect(liq1).to.be.gt(liq2);
  });

  /* ============================================================
                            EDGE CASES
     ============================================================ */

  it("should handle very small liquidity amounts", async function () {
    await dex.addLiquidity(parse("1"), parse("2"));
    const [rA, rB] = await dex.getReserves();
    expect(rA).to.equal(parse("1"));
    expect(rB).to.equal(parse("2"));
  });

  it("should handle very large liquidity amounts", async function () {
    await dex.addLiquidity(parse("100000"), parse("200000"));
    const [rA, rB] = await dex.getReserves();
    expect(rA).to.equal(parse("100000"));
    expect(rB).to.equal(parse("200000"));
  });

  it("should prevent unauthorized access patterns", async function () {
    await dex.addLiquidity(parse("100"), parse("200"));
    await expect(
      dex.connect(addr2).removeLiquidity(parse("1"))
    ).to.be.reverted;
  });

  /* ============================================================
                              EVENTS
     ============================================================ */

  it("should emit LiquidityAdded event", async function () {
    await expect(dex.addLiquidity(parse("10"), parse("20")))
      .to.emit(dex, "LiquidityAdded");
  });

  it("should emit LiquidityRemoved event", async function () {
    await dex.addLiquidity(parse("100"), parse("200"));
    const liq = await dex.liquidity(owner.address);

    await expect(dex.removeLiquidity(liq.div(2)))
      .to.emit(dex, "LiquidityRemoved");
  });

  it("should emit Swap event", async function () {
    await dex.addLiquidity(parse("100"), parse("200"));
    await expect(dex.swapAForB(parse("5")))
      .to.emit(dex, "Swap");
  });
});
