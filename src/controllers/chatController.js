const expressAsyncHandler = require("express-async-handler");

const Chat = require("../models/chatModel");
const User = require("../models/userModel");
const ApiError = require("../utils/ApiError");

//creating and fetching one-one chat
exports.createPrivateChat = expressAsyncHandler(async (req, res) => {
  const { userId } = req.body;
  if (!userId) {
    throw new ApiError("User Id is required", 400);
  }
  if (userId === req.user._id.toString()) {
    throw new ApiError("Cannot create a private chat with yourself", 400);
  }
  const targetUser = await User.findById(userId).select("_id");
  if (!targetUser) {
    throw new ApiError("User not found", 404);
  }

  let chat = await Chat.findOne({
    isGroup: false,
    $and: [
      { usersRef: { $elemMatch: { $eq: req.user._id } } },
      { usersRef: { $elemMatch: { $eq: userId } } }
    ]
  });

  if (!chat) {
    chat = new Chat({
      chatName: "Private Chat",
      isGroup: false,
      usersRef: [req.user._id, userId]
    });
    chat = await chat.save();
  }
  chat = await chat.populate("usersRef", "username _id");
  res.status(200).json(chat);
});

exports.fetchPrivateChats = expressAsyncHandler(async (req, res) => {
  const { searchTerm } = req.query;

  // Base search criteria for private (non-group) chats involving the current user
  let searchCriteria = {
    isGroup: false,
    usersRef: { $elemMatch: { $eq: req.user._id } }
  };

  // Fetch all private chats involving the current user
  let chats = await Chat.find(searchCriteria)
    .populate("usersRef", "username name avatar _id")
    .populate("latestMessage")
    .sort({ updatedAt: -1 });

  // Filter out chats where the only user in usersRef is the requesting user
  chats = chats.filter(chat =>
    chat.usersRef.some(user => user._id.toString() !== req.user._id.toString())
  );

  // If a search term is provided, further filter chats to include only those where
  // the other user's username matches the search term
  if (searchTerm) {
    const escapedSearch = searchTerm.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    const searchRegex = new RegExp(escapedSearch, "i");
    chats = chats.filter(chat => {
      // Find the user in the chat who is not the requesting user
      const otherUser = chat.usersRef.find(user => user._id.toString() !== req.user._id.toString());
      // Return true if the other user's username matches the search term
      return otherUser && searchRegex.test(otherUser.username);
    });
  }

  res.status(200).json(chats);
});


exports.createGroupChat = expressAsyncHandler(async (req, res) => {
  const requestedUsers = Array.isArray(req.body.users) ? req.body.users : [];
  let users = new Set([...requestedUsers, req.user._id]);
  users = Array.from(users);
  const { chatName } = req.body;
  if (!chatName) {
    throw new ApiError("Chat name is required", 400);
  }
  if (users.length < 2) {
    return res.status(400).json({ message: "Group members are required" });
  }
  const existingUsers = await User.find({
    _id: { $in: users }
  }).select("_id");
  if (existingUsers.length !== users.length) {
    throw new ApiError("One or more group users do not exist", 400);
  }
  const chat = new Chat({
=======
  const chat = new Chat({
>>>>>>> fa44f9a (enhance project)
    chatName,
    isGroup: true,
    usersRef: users,
    picture: req.body.picture,
    groupAdmin: req.user._id
  });
  const savedChat = await chat.save();
  res.status(200).json(savedChat);
});

exports.fetchGroupChats = expressAsyncHandler(async (req, res) => {
  const { searchTerm } = req.query;

  let searchCriteria = {
    isGroup: true,
    usersRef: { $elemMatch: { $eq: req.user._id } }
  };

  if (searchTerm) {
    const escapedSearch = searchTerm.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    searchCriteria = {
      ...searchCriteria,
      chatName: { $regex: escapedSearch, $options: "i" }
    };
  }

  const chats = await Chat.find(searchCriteria)
    .populate("usersRef", "username name avatar _id")
    .populate("groupAdmin", "username name avatar _id")
    .populate("latestMessage");

  res.status(200).json(chats);
});

exports.renameGroup = expressAsyncHandler(async (req, res) => {
  const { chatId, chatName } = req.body;
  const chat = await Chat.findOne({ _id: chatId, groupAdmin: req.user._id });
  if (!chat) {
    throw new ApiError("Group not found or you are not the group admin", 404);
  }
  const updatedChat = await Chat.findByIdAndUpdate(
    chatId,
    {
      chatName
    },
    {
      new: true //to return the new name of the group
    }
  )
    .populate("usersRef", "-password")
    .populate("groupAdmin", "-password");

  if (!updatedChat) {
    throw new ApiError("Group not found", 404);
  } else {
    res.json(updatedChat);
  }
});
exports.addToGroup = expressAsyncHandler(async (req, res) => {
  const { chatId, userId } = req.body;
  const isAdmin = await Chat.findOne({ _id: chatId, groupAdmin: req.user._id });
  if (!isAdmin) {
    throw new ApiError("Group not found or you are not the group admin", 404);
  }
  if (!await User.findById(userId).select("_id")) {
    throw new ApiError("User not found", 404);
  }
  const updatedGroupMembers = await Chat.findByIdAndUpdate(
    chatId,
    { $addToSet: { usersRef: userId } },
    { new: true }
  )
    .populate("usersRef", "-password")
    .populate("groupAdmin", "-password");

  if (!updatedGroupMembers) {
    throw new ApiError("Group not found", 404);
  } else {
    res.json(updatedGroupMembers);
  }
});
exports.removeFromGroup = expressAsyncHandler(async (req, res) => {
  const { chatId, userId } = req.body;

  const isAdmin = await Chat.findOne({ _id: chatId, groupAdmin: req.user._id });
  if (!isAdmin) {
    throw new ApiError("Group not found or you are not the group admin", 404);
  }
  if (isAdmin.groupAdmin.toString() === userId) {
    throw new ApiError("The group admin cannot be removed", 400);
  }
  const updatedGroupMembers = await Chat.findByIdAndUpdate(
    chatId,
    { $pull: { usersRef: userId } },
    { new: true }
  )
    .populate("usersRef", "-password")
    .populate("groupAdmin", "-password");

  if (!updatedGroupMembers) {
    throw new ApiError("Group not found", 404);
  } else {
    res.json(updatedGroupMembers);
  }
});
