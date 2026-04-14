import React, { useState } from 'react';
import RoleReveal from '../components/RoleReveal';

const Game = ({ gameData }) => {
    const [ ready, setReady ] = useState(false);

    if (!ready) {
        return <RoleReveal role={gameData?.role} onReady={() => setReady(true)} />
    }

    return (
        <div className='page'>
            <p> Игра началась! </p>
        </div>
    );
};

export default Game;
