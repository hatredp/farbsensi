// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

contract DailyCheckIn {
    mapping(uint256 => address) public fidCustodyWallet;
    
    mapping(uint256 => mapping(bytes32 => uint256)) public checkIns;
    
    address public owner;
    
    event CheckInRecorded(
        uint256 indexed fid,
        address indexed wallet,
        bytes32 indexed dateHash,
        uint256 timestamp
    );
    
    event FidWalletRegistered(
        uint256 indexed fid,
        address indexed wallet
    );
    
    modifier onlyOwner() {
        require(msg.sender == owner, "Only owner");
        _;
    }
    
    constructor() {
        owner = msg.sender;
    }
    
    function registerFidWallet(uint256 _fid, address _wallet) external onlyOwner {
        require(_fid > 0, "Invalid FID");
        require(_wallet != address(0), "Invalid wallet");
        
        fidCustodyWallet[_fid] = _wallet;
        emit FidWalletRegistered(_fid, _wallet);
    }
    
    function registerSelf(uint256 _fid) external {
        require(_fid > 0, "Invalid FID");
        require(fidCustodyWallet[_fid] == address(0), "FID already registered");
        
        fidCustodyWallet[_fid] = msg.sender;
        emit FidWalletRegistered(_fid, msg.sender);
    }
    
    function recordCheckIn(uint256 _fid, string memory _checkInDate) external {
        require(_fid > 0, "Invalid FID");
        require(bytes(_checkInDate).length > 0 && bytes(_checkInDate).length <= 10, "Invalid date");
        require(fidCustodyWallet[_fid] == msg.sender, "Not authorized for this FID");
        
        bytes32 dateHash = keccak256(abi.encodePacked(_checkInDate));
        
        require(checkIns[_fid][dateHash] == 0, "Already checked in for this date");
        
        checkIns[_fid][dateHash] = block.timestamp;
        
        emit CheckInRecorded(_fid, msg.sender, dateHash, block.timestamp);
    }
    
    function hasCheckedIn(uint256 _fid, string memory _checkInDate)
        external
        view
        returns (bool)
    {
        bytes32 dateHash = keccak256(abi.encodePacked(_checkInDate));
        return checkIns[_fid][dateHash] > 0;
    }
    
    function getCheckInTimestamp(uint256 _fid, string memory _checkInDate)
        external
        view
        returns (uint256)
    {
        bytes32 dateHash = keccak256(abi.encodePacked(_checkInDate));
        return checkIns[_fid][dateHash];
    }
    
    function getFidWallet(uint256 _fid) external view returns (address) {
        return fidCustodyWallet[_fid];
    }
}
