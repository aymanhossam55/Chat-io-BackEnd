const { Server } = require("socket.io");
const http = require("http");
const User = require("./src/models/userModel");
const Chat = require("./src/models/chatModel");
const Message = require("./src/models/messageModel");
const PORT = process.env.PORT || 5000;
const app = require("./app");

const server = http.createServer(app);

server.listen(PORT, "0.0.0.0", () => {
  console.log(
    `Server running in ${process.env.NODE_ENV} mode on http://127.0.0.1:${PORT}`
  );
});

//Setup Socket.io
const clientOrigins = (process.env.CLIENT_URL || "")
  .split(",")
  .map((origin) => origin.trim())
  .filter(Boolean);

const io = new Server(server, {
  cors: {
    origin: clientOrigins.length > 1 ? clientOrigins : clientOrigins[0] || false,
    credentials: true
  }
});
app.set("io", io);

const socketsByUser = new Map();

const addUserSocket = (userId, socketId) => {
  const key = String(userId);
  if (!socketsByUser.has(key)) {
    socketsByUser.set(key, new Set());
  }
  socketsByUser.get(key).add(socketId);
};

const removeUserSocket = (userId, socketId) => {
  const key = String(userId);
  const sockets = socketsByUser.get(key);
  if (!sockets) return;
  sockets.delete(socketId);
  if (sockets.size === 0) {
    socketsByUser.delete(key);
  }
};

const setUserOnline = async (socket, userId) => {
  if (!userId) return;
  const key = String(userId);
  socket.data.userId = key;
  addUserSocket(key, socket.id);
  socket.join(key);

  try {
    const user = await User.findByIdAndUpdate(
      key,
      { isOnline: true },
      { new: true }
    ).select("_id isOnline lastSeen lastSeenVisibility");
    if (user) {
      const payload = {
        userId: user._id,
        isOnline: true,
        lastSeen: user.lastSeen,
        lastSeenVisibility: user.lastSeenVisibility
      };
      io.emit("userOnline", payload);
      io.emit("userStatusChanged", payload);
      io.emit("presenceChanged", payload);
    }
  } catch (error) {
    console.error("Presence update failed:", error.message);
  }
};

const setUserOffline = async (socket, targetUserId) => {
  const userId = targetUserId || socket.data.userId;
  if (!userId) return;
  const key = String(userId);

  removeUserSocket(key, socket.id);
  if (socket.data.userId === key) {
    socket.data.userId = null;
  }

  if (!socketsByUser.has(key)) {
    try {
      const lastSeen = new Date();
      const user = await User.findByIdAndUpdate(
        key,
        { isOnline: false, lastSeen },
        { new: true }
      ).select("_id isOnline lastSeen lastSeenVisibility");
      if (user) {
        const payload = {
          userId: user._id,
          isOnline: false,
          lastSeen,
          lastSeenVisibility: user.lastSeenVisibility
        };
        io.emit("userOffline", payload);
        io.emit("userStatusChanged", payload);
        io.emit("presenceChanged", payload);
      }
    } catch (error) {
      console.error("Presence disconnect update failed:", error.message);
    }
  }
};

const emitToChatAndUsers = (emitter, chatId, userIds = []) => {
  let target = emitter.to(String(chatId));
  userIds.forEach((member) => {
    const memberId = String(member?._id || member || "");
    if (memberId) {
      target = target.to(memberId);
    }
  });
  return target;
};

const markMessageDelivered = async (messageId, chatId, userIds = []) => {
  if (!messageId) return;
  try {
    const deliveredAt = new Date();
    const message = await Message.findOneAndUpdate(
      { _id: messageId, status: "sent" },
      {
        status: "delivered",
        deliveredAt,
        isDelivered: true
      },
      { new: true }
    );
    if (!message) return;

    const targetChatId = String(chatId || message.chatRef);
    let targetUsers = userIds;
    if (!Array.isArray(targetUsers) || targetUsers.length === 0) {
      const chat = await Chat.findById(targetChatId).select("usersRef");
      targetUsers = chat?.usersRef || [];
    }

    emitToChatAndUsers(io, targetChatId, targetUsers).emit("messageDelivered", {
      messageId: message._id,
      chatId: targetChatId,
      deliveredAt,
      status: "delivered"
    });
  } catch (error) {
    console.error("Mark message delivered failed:", error.message);
  }
};

const handleMarkAsRead = async (socket, payload) => {
  const chatId = payload?.chatId || payload;
  const readerId = payload?.userId || payload?.readerId || socket.data.userId;
  const messageId = payload?.messageId;
  if (!chatId || !readerId) return;

  try {
    const chat = await Chat.findById(chatId).select("usersRef");
    if (!chat || !chat.usersRef.some((id) => id.toString() === readerId.toString())) {
      return;
    }

    const readAt = new Date();
    const result = await Message.updateMany(
      {
        chatRef: chatId,
        sender: { $ne: readerId },
        status: { $ne: "read" }
      },
      {
        $set: { status: "read", readAt, isSeen: true },
        $addToSet: { readBy: readerId }
      }
    );

    const readUpdate = {
      chatId: String(chatId),
      readerId,
      ...(messageId ? { messageId } : {}),
      readAt,
      status: "read",
      modifiedCount: result.modifiedCount
    };
    const target = emitToChatAndUsers(io, chatId, chat.usersRef);
    target.emit("messageRead", readUpdate);
    target.emit("messagesRead", readUpdate);
  } catch (error) {
    console.error("Mark messages read failed:", error.message);
  }
};

io.on("connection", (socket) => {
  process.env.NODE_ENV === "development" &&
    console.log(`⚡: ${socket.id} user just connected`);

  socket.on("subscribe", async (userId) => {
    process.env.NODE_ENV === "development" &&
      console.log(`⚡: ${socket.id} subscribe to room ${userId}`);
    if (!userId) return;
    await setUserOnline(socket, userId);
    socket.emit("connected");
  });

  socket.on("joinChat", (room) => {
    process.env.NODE_ENV === "development" &&
      console.log(`⚡: ${socket.id} joined room ${room}`);
    socket.join(room);
  });

  socket.on("typing", (room, username) => {
    process.env.NODE_ENV === "development" &&
      console.log(`⚡: ${username} is typing in room ${room}`);
    socket.broadcast.to(room).emit("typing", username);
  });

  socket.on("stopTyping", (room) => {
    process.env.NODE_ENV === "development" &&
      console.log(`⚡: ${socket.id} stopped typing in room ${room}`);
    socket.broadcast.to(room).emit("stopTyping");
  });

  socket.on("newMessage", async (message) => {
    process.env.NODE_ENV === "development" &&
      console.log(`⚡: ${socket.id} sent message: ${message}`);
    const chatId = message?.chatRef?._id || message?.chatRef;
    if (!chatId) return;

    try {
      let usersRef = message?.chatRef?.usersRef;
      if (!Array.isArray(usersRef)) {
        const chat = await Chat.findById(chatId).select("usersRef");
        usersRef = chat?.usersRef || [];
      }

      const senderId = String(message?.sender?._id || message?.sender || "");
      const recipientIds = usersRef
        .map((member) => String(member?._id || member || ""))
        .filter((memberId) => memberId && memberId !== senderId);

      emitToChatAndUsers(socket.broadcast, chatId, recipientIds).emit(
        "messageReceived",
        message
      );

      const hasOnlineRecipient = recipientIds.some((memberId) =>
        socketsByUser.has(memberId)
      );

      if (hasOnlineRecipient && message?._id) {
        await markMessageDelivered(message._id, chatId, usersRef);
      }
    } catch (error) {
      console.error("newMessage handling failed:", error.message);
      socket.broadcast.to(String(chatId)).emit("messageReceived", message);
    }
  });

  socket.on("messageReceived", (message) => {
    process.env.NODE_ENV === "development" &&
      console.log(`⚡: ${socket.id} received message: ${message}`);
    const chatId = message?.chatRef?._id || message?.chatRef;
    if (!chatId) return;
    socket.broadcast.to(String(chatId)).emit("messageReceived", message);
  });

  socket.on("messageDelivered", async (payload) => {
    const messageId = payload?.messageId || payload?._id;
    const chatId = payload?.chatId || payload?.chatRef?._id || payload?.chatRef;
    await markMessageDelivered(messageId, chatId);
  });

  socket.on("markAsRead", async (payload) => {
    await handleMarkAsRead(socket, payload);
  });

  socket.on("markMessagesRead", async (payload) => {
    await handleMarkAsRead(socket, payload);
  });

  socket.on("newChat", (chat, creatorId) => {
    process.env.NODE_ENV === "development" &&
      console.log(`⚡: ${socket.id} create chat: ${chat}`);
    chat.usersRef.forEach((user) => {
      if (user._id === creatorId) {
        return;
      }
      socket.join(user._id);
      socket.broadcast.to(user._id).emit("chatCreated", chat);
      socket.leave(user._id);
    });
  });

  // socket.on("newNotification", async (notification) => {
  //   process.env.NODE_ENV === "development" &&
  //     console.log(
  //       `⚡: ${socket.id} sent notification: ${JSON.stringify(notification)}`
  //     );
  //   socket.join(notification.receiver._id);
  //   socket.broadcast
  //     .to(notification.receiver._id)
  //     .emit("notificationReceived", notification);
  //   socket.leave(notification.receiver._id);
  // });

  socket.on("leaveChat", (chatId) => {
    socket.leave(chatId);
    process.env.NODE_ENV === "development" &&
      console.log(`⚡: ${socket.id} left chat ${chatId}`);
  });

  socket.on("unsubscribe", async (userId) => {
    if (userId) {
      socket.leave(String(userId));
    }
    await setUserOffline(socket, userId);
    process.env.NODE_ENV === "development" &&
      console.log(`⚡: ${socket.id} left room ${userId}`);
  });

  socket.on("disconnect", async () => {
    socket.leaveAll();
    await setUserOffline(socket);
    process.env.NODE_ENV === "development" &&
      console.log(`⚡: ${socket.id} user just disconnected`);
  });
});

process.on("unhandledRejection", (err) => {
  console.error(err.name, err.message);
  server.close(() => {
    console.error("UNHANDLED REJECTION! Shutting down...");
    process.exit(1);
  });
});
