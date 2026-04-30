import cors from "cors";
import { Server } from "socket.io";
import express from "express";
import http from "http";
import { initSocket } from "./socket/index";

const app = express();

app.use(cors());
app.use(express.json());

const httpServer = http.createServer(app);
const io = new Server(httpServer, {
    cors: {
        origin: "*",
    },
});

// подключаем всю логику сокетов
initSocket(io);

app.get("/", (req, res) => {
    res.send("Hello from Rizo!");
});

const PORT = process.env.PORT || 3001;

httpServer.listen(PORT, () => {
    console.log(`listening on *:${PORT}`);
});