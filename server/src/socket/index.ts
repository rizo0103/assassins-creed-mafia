import { Server } from "socket.io";

interface Player {
    id: string,
    name: string,
    isHost: boolean,
};

interface Room {
    id: string,
    players: Player[],
};

const rooms = new Map<string, Room>();

export function initSocket(io: Server) {
    io.on("connection", (socket) => {
        socket.on("create_room", ({ playerName }: { playerName: string }) => {
            const roomId = Math.random().toString(36).substring(2, 8).toUpperCase();
            const player: Player = { id: socket.id, name: playerName, isHost: true };
            const room: Room = { id: roomId, players: [player] };

            rooms.set(roomId, room);
            socket.join(roomId);
            io.to(roomId).emit("room_joined", { roomId, players: room.players });
        });

        socket.on("join_room", ({ roomId, playerName }: { roomId: string, playerName: string }) => {
            const room = rooms.get(roomId);
            if (!room) {
                socket.emit("error", "Комната не найдена");
                return;
            }
            const player: Player = { id: socket.id, name: playerName, isHost: false };

            room.players.push(player);
            socket.join(roomId);
            io.to(roomId).emit("room_joined", { roomId, players: room.players });
        });
    });
}