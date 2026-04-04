import cors from "cors";
import { Server } from "socket.io";
import express from "express";
import http from "http";
import "./socket/index";

const app = express();

app.use(cors());
app.use(express.json());

const httpServer = http.createServer(app);
const io = new Server(httpServer, {
    cors: {
        origin: "*",
    },
});

io.on("connection", socket => {
    console.log("a user connected: " + socket.id);

    socket.on("disconnect", () => {
        console.log("user disconnected: " + socket.id);
    });
});

httpServer.listen(3001, () => {
    console.log("listening on *:3001");
});

export { io };
