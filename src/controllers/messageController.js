const Message = require("../models/messageModel");
const Chat = require("../models/chatModel");
const Notification = require("../models/notificationModel"); // Import Notification model
const expressAsyncHandler = require("express-async-handler");
const ApiError = require("../utils/ApiError");

exports.sendMessage = expressAsyncHandler(async (req, res) => {
    const { content, contentType, chatId } = req.body;

    const chat = await Chat.findById(chatId);
    if (!chat) {
<<<<<<< HEAD
      throw new ApiError("Chat not found", 404);
    }
    const isMember = chat.usersRef.some((userId) => userId.toString() === req.user._id.toString());
    if (!isMember) {
      throw new ApiError("You are not a member of this chat", 403);
    }

>>>>>>> 1773203 (return everything)
=======
      return res.status(404).json({ success: false, message: "Chat not found." });
    }
    const isMember = chat.usersRef.some((userId) => userId.toString() === req.user._id.toString());
    if (!isMember) {
      return res.status(403).json({ success: false, message: "You are not a member of this chat." });
    }

>>>>>>> fa44f9a (enhance project)
    // Create a new message
    let message = new Message({
      sender: req.user._id,
      content: content.trim(),
      contentType: contentType || "text", // Default content type to 'text' if not provided
      chatRef: chatId,
      isSeen: false,
      isDelivered: false,
    });

    // Save the message to the database
    message = await message.save();

    // Update the Chat with the latest message
    await Chat.findByIdAndUpdate(chatId, { latestMessage: message._id });

    // Find the chat to get the users involved
    await chat.populate("usersRef", "_id");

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
});


// Fetch messages for a chat or group chat or search messages
exports.getMessages = expressAsyncHandler(async (req, res) => {
  const page = Math.max(parseInt(req?.query?.page, 10) || 1, 1);
  const limit = Math.min(Math.max(parseInt(req?.query?.limit, 10) || 7, 1), 100);
  const skip = (page - 1) * limit;
  const { chatId } = req.params;
  const chat = await Chat.findById(chatId).select("usersRef");
  if (!chat) {
    throw new ApiError("Chat not found", 404);
  }
  const isMember = chat.usersRef.some((userId) => userId.toString() === req.user._id.toString());
  if (!isMember) {
    throw new ApiError("You are not a member of this chat", 403);
  }
  const filterObject = req.query.search
    ? {
        chatRef: chatId,
        $or: [
          { content: { $regex: req.query.search.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), $options: "i" } },
          { contentType: { $regex: req.query.search.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), $options: "i" } }
        ]
      }
    : { chatRef: chatId };
  const documents = await Message.countDocuments(filterObject);

  const messages = await Message.find(filterObject)
    .sort("createdAt")
    .skip(skip)
    .limit(limit)
    .select(
      "_id sender content contentType isSeen isDelivered updatedAt createdAt chatRef"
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
