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
        return this.rooms.delete(roomId);
    }

    public addPlayerToRoom(roomId: string, player: Player) {
        const room = this.rooms.get(roomId);
        if (!room) return false;

        room.getPlayers().push(player);
        return true;
    }
}

export default GameManager;
