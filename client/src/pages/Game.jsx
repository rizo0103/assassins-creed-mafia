import React from 'react';

const Game = ({ gameData }) => {
    return (
        <div className='page'>
            <p> Твоя роль: {gameData?.role} </p>
        </div>
    );
};

export default Game;
