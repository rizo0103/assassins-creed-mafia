import { Server } from "socket.io";
import { Player, Room } from "../game/GameRoom";
import GameManager from "../game/GameManager";

export function initSocket(io: Server) {
    const gameManager = new GameManager(io);

    io.on("connection", (socket) => {
        socket.on("create_room", ({ playerName }: { playerName: string }) => {
            const roomId = Math.random().toString(36).substring(2, 8).toUpperCase();
            const player: Player = { id: socket.id, name: playerName, isHost: true, isDead: false };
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
            const player: Player = { id: socket.id, name: playerName, isHost: false, isDead: false };

            socket.join(roomId);
            gameManager.addPlayerToRoom(roomId, player);
        });

        socket.on("start_game", ({ roomId }: { roomId: string }) => {
            const room = gameManager.getRoom(roomId);
            if (!room) {
                socket.emit("error", "Комната не найдена");
                return;
            }

            room.startGame();
            const templars = room.getPlayers().filter(p => p.role === "templar" || p.role === "master_templar");
            
            templars.forEach(templar => {
                console.log("SENDING TO: ", templar);
                io.to(templar.id).emit("templar_list", templars);
            })
        });

        socket.on("night_action", ({ roomId, role, targetId }: { roomId: string, role: string, targetId: string }) => {
            if (!roomId || !role || !targetId) {
                socket.emit("error", "Некорректные данные для ночного действия");
                return;
            }

            const room = gameManager.getRoom(roomId);
            if (!room) {
                socket.emit("error", "Комната не найдена");
                return;
            }

            if (room.getPhase() !== "night") {
                socket.emit("error", "Ночное действие не активно");
            }

            room.handleNightAction(role, targetId);
        });

        socket.on("vote", ({ roomId, targetId, voterId }: {roomId: string, targetId: string, voterId: string}) => {
            if (!roomId || !targetId || !voterId) {
                socket.emit("error", "Данные голосования неверные");
                return ;
            }

            const room = gameManager.getRoom(roomId);

            if (!room) {
                socket.emit("error", "Комната не найдена");
                return;
            }

            if (room.getPhase() !== "vote") {
                socket.emit("error", "Голосование не активно");
                return ;
            }

            room.handleVote(targetId, voterId);
        });

        socket.on("send_message", ({ text, sender, roomId, senderId }: {text: string, sender: string, roomId: string, senderId: string}) => {
            gameManager.sendMessage(text, sender, senderId, roomId);
        });

        socket.on("disconnect", () => {
            // update room players;
            const room = gameManager.getRoomByPlayerId(socket.id);
            if (!room) return;

            if (gameManager.removePlayer(socket.id)) {
                socket.to(room.getId()).emit("player_left", { playerId: socket.id });
            }

            if (room.getPlayers().length === 0) {
                gameManager.removeRoom(room.getId());
            }
        });
    });

}
