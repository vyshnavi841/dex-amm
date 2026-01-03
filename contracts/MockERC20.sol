// SPDX-License-Identifier: MIT
pragma solidity ^0.8.19;

import "@openzeppelin/contracts/token/ERC20/ERC20.sol";

/// @title Mock ERC20 Token
/// @author ---
/**
 * @notice Simple ERC20 token used for testing the DEX
 * @dev Mints an initial supply to the deployer and allows minting for tests
 */
contract MockERC20 is ERC20 {
    /**
     * @notice Deploy the mock token and mint initial supply
     * @param name Token name
     * @param symbol Token symbol
     */
    constructor(string memory name, string memory symbol) ERC20(name, symbol) {
        _mint(msg.sender, 1_000_000 * 10 ** decimals());
    }

    /**
     * @notice Mint tokens for testing purposes
     * @param to Recipient address
     * @param amount Amount to mint (in wei)
     */
    function mint(address to, uint256 amount) external {
        _mint(to, amount);
    }
}
