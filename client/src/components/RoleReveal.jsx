import PlayerIcon from "./PlayerIcon"

const ROLES = {
    assassin: {
        name: "Ассасин",
        icon: "assets/assassin.png",
        description: "Ты часть Братства. Найди тамплиера среди своих и вынеси приговор на голосовании.",
        badge: "badge-assassin",
        color: "var(--gold)"
    },
    templar: {
        name: "Тамплиер",
        icon: "assets/templar.png",
        description: "Ты затесался среди ассасинов. Твоя цель убить всех ассасинов и следоавть указаниям магистра",
        badge: "badge-templar",
        color: "var(--red-light)"
    },
    master_templar: {
        name: "Магистр Тамплиеров",
        icon: "assets/master_templar.png",
        description: "Ты магистр затеявшийся среди ассасинов со своими подопечными. Оставайся незамеченным и устраняй братьев ночью.",
        badge: "badge-templar",
        color: "var(--red-light)",
    },
    healer: {
        name: "Лекарь",
        icon: "assets/healer.png",
        description: "Ты лечишь раны братства. Каждую ночь защищай одного игрока от устранения.",
        badge: "badge-healer",
        color: "#5aaa6a"
    },
    davinci: {
        name: "Леонардо да Винчи",
        icon: "assets/davinci.png",
        description: "Твои изобретения раскрывают тайны. Узнай роль одного игрока — но зарядов всего три.",
        badge: "badge-davinci",
        color: "#7a90dd"
    },
    machiavelli: {
        name: "Макиавелли",
        icon: "assets/machiavelli.png",
        description: "Ты мастер интриг. Каждую ночь блокируй действие одного игрока.",
        badge: "badge-machiavelli",
        color: "#ba8a4a"
    }
}

const RoleReveal = ({ role, onReady }) => {
    const roleData = ROLES[role]

    return (
        <div className='page'>
            <div className='card animate-fade-in' style={{ maxWidth: '400px', width: '100%' }}>

                <div className='role-reveal'>

                    <span className='role-icon'> <PlayerIcon src={roleData.icon} size="256px" /> </span>

                    <div className='role-name' style={{ color: roleData.color }}>
                        {roleData.name}
                    </div>

                    <div className='divider' style={{ margin: '1rem 0' }} />

                    <p className='role-desc'>
                        {roleData.description}
                    </p>

                    <div style={{ marginTop: '2rem' }}>
                        <button className='btn btn-primary btn-full' onClick={onReady}>
                            Я готов, fratello
                        </button>
                    </div>

                </div>

            </div>
        </div>
    )
}

export default RoleReveal