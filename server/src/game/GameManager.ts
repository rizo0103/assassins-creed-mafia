import { Server } from "socket.io";
import GameRoom, { Player, Room } from "./GameRoom";

class GameManager {
    private rooms: Map < string, GameRoom > = new Map();
    private io: Server;

    constructor(io: Server) {
        this.io = io;
    }

    public createRoom(roomId: string, players: Player[]) {
        const gameRoom = new GameRoom(this.io, roomId, players);

        this.rooms.set(roomId, gameRoom);
        return gameRoom;
    }

    public getRoom(roomId: string) {
        return this.rooms.get(roomId) || undefined;
    }

    public removeRoom(roomId: string) {
        if (this.rooms.get(roomId)) {
            this.rooms.get(roomId)?.destroy();
            this.rooms.delete(roomId);
            return true;
        }
        return false;
    }

    public addPlayerToRoom(roomId: string, player: Player) {
        const room = this.rooms.get(roomId);
        if (!room) return false;

        room.addPlayer(player);
        return true;
    }

    public removePlayer(playerId: string) {
        let room : GameRoom | undefined = this.getRoomByPlayerId(playerId);
        
        if (!room) {
            this.io.emit("error", "Комната не найдена");
            return ;
        }

        return room.removePlayer(playerId);
    }

    public getRoomByPlayerId(playerId: string) : GameRoom | undefined {
        let neededRoom : GameRoom | undefined = undefined;

        this.rooms.forEach(room => {
            if (room.getPlayers().find(player => player.id === playerId)) {
                neededRoom = room;
            }
           
            if (neededRoom) return;
        });

        return neededRoom;
    }

    public sendMessage(text : string, sender : string, senderId : string, roomId : string) {
        if (!text || !sender || !senderId || !roomId) {
            this.io.to(senderId).emit("error_message", "Сообщение не полноценно");
            return ;
        }

        const room = this.rooms.get(roomId);

        if (!room) {
            this.io.emit("error", "Комната не найдена");
            return ;
        }

        const player = room.getPlayers().find(player => player.id === senderId);
        
        if (player?.isDead) {
            this.io.to(senderId).emit("error_message", `VPN между миром живых и мёртвых вышел из строя !!!`);
            return ;
        }
        if (room.getPhase() !== "day") {
            this.io.to(senderId).emit("error_message", "Обсуждение доступно днём !");
            return ;
        }

        this.io.to(roomId).emit("message", `${sender}: ${text}`);
    }
}

export default GameManager;
