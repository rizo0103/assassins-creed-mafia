import { Server } from "socket.io";
import { Player, Room } from "../game/GameRoom";
import GameManager from "../game/GameManager";

const rooms = new Map<string, Room>();

export function initSocket(io: Server) {
    const gameManager = new GameManager(io);

    io.on("connection", (socket) => {
        socket.on("create_room", ({ playerName }: { playerName: string }) => {
            const roomId = Math.random().toString(36).substring(2, 8).toUpperCase();
            const player: Player = { id: socket.id, name: playerName, isHost: true };
            const room = gameManager.createRoom(roomId, [player]);

            socket.join(roomId);
            io.to(roomId).emit("room_joined", { roomId, players: room.getPlayers() });
        });

        socket.on("join_room", ({ roomId, playerName }: { roomId: string, playerName: string }) => {
            const room = gameManager.getRoom(roomId);
            if (!room) {
                socket.emit("error", "Комната не найдена");
                return;
            }
            const player: Player = { id: socket.id, name: playerName, isHost: false };

            gameManager.addPlayerToRoom(roomId, player);
            socket.join(roomId);
            io.to(roomId).emit("room_joined", { roomId, players: room.getPlayers() });
        });

        socket.on("start_game", ({ roomId }: { roomId: string }) => {
            const room = gameManager.getRoom(roomId);
            if (!room) {
                socket.emit("error", "Комната не найдена");
                return;
            }

            room.startGame();
            io.to(roomId).emit("game_started");
        });
    });

}
