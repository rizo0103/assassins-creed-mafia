import { Server } from "socket.io";

interface Player {
    id: string,
    name: string,
    isHost: boolean,
    role?: string,
};

interface Room {
    id: string,
    players: Player[],
    phase: "waiting" | "night" | "day" | "vote" | "end",
    
    nightActions: {
        templarTarget?: string,
        healerTarget?: string,
        davinciTarget?: string,
        machiavelliTarget?: string,
    },
    
    votes: {
        [playerId: string]: string, // id игрока -> id того, за кого он голосует
    },

    timer?: NodeJS.Timeout,
    round: number,
};

const rooms = new Map<string, Room>();

export function initSocket(io: Server) {
    io.on("connection", (socket) => {
        socket.on("create_room", ({ playerName }: { playerName: string }) => {
            const roomId = Math.random().toString(36).substring(2, 8).toUpperCase();
            const player: Player = { id: socket.id, name: playerName, isHost: true };
            const room: Room = { id: roomId, players: [player], phase: "waiting", nightActions: {}, votes: {}, round: 1 };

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

        socket.on("start_game", ({ roomId }: { roomId: string }) => {
            const room = rooms.get(roomId);
            if (!room) {
                socket.emit("error", "Комната не найдена");
                return;
            }

            assignRoles(roomId, io);
            io.to(roomId).emit("game_started");
        });
    });

}

function shuffle < T > (arr: T[]) : T[] {
    for (let i = arr.length - 1; i > 0; --i) {
        const j = Math.floor(Math.random() * (i + 1));
        [arr[i], arr[j]] = [arr[j], arr[i]];
    }

    return arr;
}
 
function getRoleDistribution(playerCount: number) {
    const templars = Math.floor(playerCount / 3),
          healer = playerCount >= 4 ? 1 : 0,
          davinci = playerCount >= 7 ? 1 : 0,
          machiavelli = playerCount >= 8 ? 1 : 0,
          assassins = playerCount - templars - healer - davinci - machiavelli;

    return { templars, healer, davinci, machiavelli, assassins };
}

function assignRoles(roomId: string, io: Server) {
    const room = rooms.get(roomId);
    if (!room) return;

    const { templars, healer, davinci, machiavelli, assassins } = getRoleDistribution(room.players.length);
    const roles = [
        ...Array(templars).fill("templar"),
        ...Array(healer).fill("healer"),
        ...Array(davinci).fill("davinci"),
        ...Array(machiavelli).fill("machiavelli"),
        ...Array(assassins).fill("assassin"),
    ];

    shuffle(roles);

    room.players.forEach((player, index) => {
        player.role = roles[index];

        io.to(player.id).emit("role_assigned", { role: player.role });
    });
}
