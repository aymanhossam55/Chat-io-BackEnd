const { Server } = require("socket.io");
const http = require("http");
const PORT = process.env.PORT || 5000;
const app = require("./app");
const connectDB = require("./src/config/db");
const jwt = require("jsonwebtoken");
const Chat = require("./src/models/chatModel");
=======
const connectDB = require("./src/config/db");
>>>>>>> fa44f9a (enhance project)

const server = http.createServer(app);
const io = new Server(server, {
  cors: {
    origin: (process.env.CLIENT_URL || "").split(",").map((origin) => origin.trim()).filter(Boolean),
    credentials: true
  }
});

io.on("connection", (socket) => {
  let socketUserId = null;
  const token = socket.handshake.auth?.token;
  if (token) {
    try {
      ({ id: socketUserId } = jwt.verify(token, process.env.JWT_SECRET));
    } catch {
      socketUserId = null;
    }
  }

  process.env.NODE_ENV === "development" &&
    console.log(`⚡: ${socket.id} user just connected`);

  socket.on("subscribe", (userId) => {
    if (socketUserId && userId !== socketUserId) {
      return;
    }
    process.env.NODE_ENV === "development" &&
      console.log(`⚡: ${socket.id} subscribe to room ${userId}`);
    socket.join(userId);
    socket.emit("connected");
  });

  socket.on("joinChat", async (room) => {
    if (!room) return;
    try {
      if (socketUserId) {
        const chat = await Chat.findById(room).select("usersRef");
        if (!chat || !chat.usersRef.some((id) => id.toString() === socketUserId)) {
          return;
        }
      }
      socket.join(room);
      process.env.NODE_ENV === "development" &&
        console.log(`⚡: ${socket.id} joined room ${room}`);
    } catch {
      return;
    }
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
    if (!message?.chatRef?._id) return;
    try {
      const chat = await Chat.findById(message.chatRef._id).select("usersRef");
      if (!chat) return;
      if (socketUserId && !chat.usersRef.some((id) => id.toString() === socketUserId)) {
        return;
      }
      process.env.NODE_ENV === "development" &&
        console.log(`⚡: ${socket.id} sent message: ${message}`);
      socket.broadcast.to(message.chatRef._id).emit("messageReceived", message);
    } catch {
      return;
    }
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

  socket.on("unsubscribe", (userId) => {
    socket.leave(userId);
    process.env.NODE_ENV === "development" &&
      console.log(`⚡: ${socket.id} left room ${userId}`);
  });

  socket.on("disconnect", () => {
    socket.leaveAll();
    process.env.NODE_ENV === "development" &&
      console.log(`⚡: ${socket.id} user just disconnected`);
  });
});

const startServer = async () => {
  await connectDB();
  server.listen(PORT, () => {
    console.log(
      `Server running in ${process.env.NODE_ENV} mode on http://127.0.0.1:${PORT}`
    );
  });
};

process.on("unhandledRejection", (err) => {
  console.error(err.name, err.message);
  server.close(() => {
    console.error("UNHANDLED REJECTION! Shutting down...");
    process.exit(1);
  });
});

if (require.main === module) {
  startServer().catch((err) => {
    console.error("Failed to start server:", err.message);
    process.exit(1);
  });
}

module.exports = app;
