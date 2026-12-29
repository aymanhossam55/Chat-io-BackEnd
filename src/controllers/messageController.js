const Message = require("../models/messageModel");
const Chat = require("../models/chatModel");
const Notification = require("../models/notificationModel"); // Import Notification model
const expressAsyncHandler = require("express-async-handler");
const ApiError = require("../utils/ApiError");

exports.sendMessage = async (req, res) => {
  try {
    const { content, contentType, chatId } = req.body;
    const chat = await Chat.findById(chatId).populate("usersRef", "_id");
    if (!chat) {
      throw new ApiError("Chat not found", 404);
    }
    if (!chat.usersRef.some((user) => user._id.toString() === req.user._id.toString())) {
      throw new ApiError("You are not a member of this chat", 403);
    }

    // Create a new message
    let message = new Message({
      sender: req.user._id,
      content,
      contentType: contentType || "text", // Default content type to 'text' if not provided
      chatRef: chatId,
      isSeen: false,
      isDelivered: false,
      status: "sent",
      readBy: []
    });

    // Save the message to the database
    message = await message.save();

    // Update the Chat with the latest message
    await Chat.findByIdAndUpdate(chatId, { latestMessage: message._id });

    // Find the chat to get the users involved
    // Create a notification for all users in the chat except the sender
    const receiverIds = chat.usersRef
      .filter((user) => user._id.toString() !== req.user._id.toString())
      .map((user) => user._id);

    if (receiverIds.length > 0) {
      await Notification.create(
        receiverIds.map((receiverId) => ({
          sender: req.user._id,
          receiver: receiverId,
          message: message._id,
          chatRef: chatId,
        }))
      );
    }

    // Populate sender, chat, and users details for the response
    message = await Message.findOne({ _id: message._id })
      .populate({
        path: "sender",
        select: "username avatar _id",
        model: "User",
      })
      .populate("chatRef")
      .populate({
        path: "chatRef",
        select: "chatName isGroup usersRef",
        model: "Chat",
        populate: {
          path: "usersRef",
          select: "username avatar _id",
          model: "User",
        },
      });

    // Respond with the populated message
    res.status(201).json({
      success: true,
      data: message,
    });
  } catch (error) {
    res.status(error.statusCode || 500).json({
      success: false,
      message: error.statusCode ? error.message : "Failed to send message."
    });
  }
};


// Fetch messages for a chat or group chat or search messages
exports.getMessages = expressAsyncHandler(async (req, res) => {
  const page = parseInt(req?.query?.page) || 1;
  const limit = parseInt(req?.query?.limit) || 7;
  const skip = (page - 1) * limit;
  const { chatId } = req.params;
  const chat = await Chat.findById(chatId).select("usersRef");
  if (!chat) {
    throw new ApiError("Chat not found", 404);
  }
  if (!chat.usersRef.some((id) => id.toString() === req.user._id.toString())) {
    throw new ApiError("You are not a member of this chat", 403);
  }

  const readAt = new Date();
  const readUpdateResult = await Message.updateMany(
    {
      chatRef: chatId,
      sender: { $ne: req.user._id },
      status: { $ne: "read" }
    },
    {
      $set: {
        status: "read",
        readAt,
        isSeen: true
      },
      $addToSet: { readBy: req.user._id }
    }
  );

  if (readUpdateResult.modifiedCount > 0) {
    const io = req.app.get("io");
    if (io) {
      let target = io.to(String(chatId));
      chat.usersRef.forEach((memberId) => {
        target = target.to(String(memberId));
      });
      const readPayload = {
        chatId: String(chatId),
        readerId: req.user._id,
        readAt,
        status: "read",
        modifiedCount: readUpdateResult.modifiedCount
      };
      target.emit("messageRead", readPayload);
      target.emit("messagesRead", readPayload);
    }
  }
  const filterObject = req.query.search
    ? {
        chatRef: chatId,
        $or: [
          { content: { $regex: req.query.search, $options: "i" } },
          { contentType: { $regex: req.query.search, $options: "i" } }
        ]
      }
    : { chatRef: chatId };
  const documents = await Message.countDocuments(filterObject);

  const messages = await Message.find(filterObject)
    .sort("createdAt")
    .skip(skip)
    .limit(limit)
    .select(
      "_id sender content contentType isSeen isDelivered status deliveredAt readAt readBy updatedAt createdAt chatRef"
    )
    .populate({
      path: "sender",
      select: "username avatar _id",
      model: "User"
    })
    .populate({
      path: "chatRef",
      select: "usersRef",
      model: "Chat",
      populate: {
        path: "usersRef",
        select: "username avatar _id",
        model: "User"
      }
    });

  res.status(200).json({
    data: messages,
    length: messages.length,
    documents,
    totalPages: Math.ceil(documents / limit)
  });
});

exports.markMessagesRead = expressAsyncHandler(async (req, res) => {
  const { chatId } = req.params;
  const chat = await Chat.findById(chatId).select("usersRef");
  if (!chat) {
    throw new ApiError("Chat not found", 404);
  }
  if (!chat.usersRef.some((id) => id.toString() === req.user._id.toString())) {
    throw new ApiError("You are not a member of this chat", 403);
  }

  const readAt = new Date();
  const result = await Message.updateMany(
    {
      chatRef: chatId,
      sender: { $ne: req.user._id },
      status: { $ne: "read" }
    },
    {
      $set: { status: "read", readAt, isSeen: true },
      $addToSet: { readBy: req.user._id }
    }
  );

  res.status(200).json({
    status: "success",
    chatId,
    readerId: req.user._id,
    readAt,
    modifiedCount: result.modifiedCount
  });
});
