import React from 'react';

const PlayerIcon = ({ src, size = "64px", className = "" }) => {
    return (
        <div
            className={`ac-icon-container ${className}`}
            style={{
                width: size,
                height: size,
                '--size': size
            }}
        >
            {/* Внутреннее изображение (портрет) */}
            <div className="ac-icon-inner">
                <img
                    src={src}
                    alt="icon"
                    className="ac-icon-image"
                    loading="lazy"
                />
            </div>

            {/* Декоративная рама поверх изображения */}
            <div className="ac-icon-frame"></div>
        </div>
    );
};

export default PlayerIcon;