const axios = require('axios')
const express = require('express')
const app = express()

require('dotenv').config() 

const API_KEY = process.env.RIOT_API_KEY

const summonerSpells = {
    4: 'Flash',
    14: 'Ignite',
    12: 'Teleport',
    7: 'Heal',
    11: 'Smite',
    21: 'Barrier',
    1: 'Cleanse',
    3: 'Exhaust',
}

async function getChallengerQueue(){
    try {
    const response = await axios.get(
      `https://euw1.api.riotgames.com/lol/league/v4/masterleagues/by-queue/RANKED_SOLO_5x5`,
      {
        headers: {
          'X-Riot-Token': API_KEY,
        },
      }
    )
    console.log(response.data.entries.length)
    return response.data.entries
  } catch (error) {
    console.log(error.response.data)
  }
}

async function getPlayersFromQueue(queue){
    const limit = 40
    let index = 0

    const players = []

    for(const player of queue){
        if(index > limit){
            break
        }  

        players.push(player.puuid)


        index++
    }

    return players
}

async function getGamesFromPlayer(player_puuid){
    try {
    const response = await axios.get(
      `https://europe.api.riotgames.com/lol/match/v5/matches/by-puuid/${player_puuid}/ids?start=0&count=100&type=ranked`,
      {
        headers: {
          'X-Riot-Token': API_KEY,
        },
      }
    )
    return response.data
  } catch (error) {
    return console.error(error)
  }
}

async function getGameInfo(game_id){
    try {
        const response = await axios.get(
        `https://europe.api.riotgames.com/lol/match/v5/matches/${game_id}`,
        {
            headers: {
            'X-Riot-Token': API_KEY,
            },
        }
        )
        return response.data.info
    } catch (error) {
        return console.error(error)
    }
}

async function getGameInfoFromPlayers(players){
    const game_ids = []

    for(const player of players){
        const player_game_ids = await getGamesFromPlayer(player)
        game_ids.push(...player_game_ids)
    }

    const limit = 40
    let index = 0

    const gameInfos = []

    for(const game_id of game_ids){
        if(index > limit){
            break
        } 

        const gameInfo = await getGameInfo(game_id)

        const players_info = []

        for(const game_player of gameInfo.participants){
            const data = {
                player_name: `${game_player.riotIdGameName}#${game_player.riotIdTagline}`,
                kda: `${game_player.kills}/${game_player.deaths}/${game_player.assists}`,
                farm: game_player.totalMinionsKilled + game_player.neutralMinionsKilled,
                position: game_player.teamPosition || game_player.individualPosition || 'N/A',
                d_spell: summonerSpells[game_player.summoner1Id],
                f_spell: summonerSpells[game_player.summoner2Id],
                championName: game_player.championName
            }

            players_info.push(data)
        }
        
        gameInfos.push({
            game_id,
            game_link: `https://leagueofgraphs.com/match/br/${game_id.slice(game_id.lastIndexOf("_") + 1)}`,
            players_info
        })

        index++
    }

    return gameInfos
}

app.get("/", async (req, res)=>{
    const {kda, farm, position, d_spell, f_spell, championName} = req.query
  
    const queue = await getChallengerQueue()
    console.log(queue)
    const players = await getPlayersFromQueue(queue)
    const payload = await getGameInfoFromPlayers(players)

    const filtredPayload = payload.filter(e => {
        return e.players_info.some(player => {
            const isMatching = 
                (kda && player.kda === kda) &&
                (farm && Number(player.farm) === Number(farm)) &&
                (position && player.position === position) &&
                (d_spell && player.d_spell === d_spell) &&
                (f_spell && player.f_spell === f_spell) &&
                (championName && player.championName === championName)
            
            return isMatching
        })
    })

    res.send(filtredPayload)
})

app.get("/list", async (req, res)=>{  
    const queue = await getChallengerQueue()
    const players = await getPlayersFromQueue(queue)
    const payload = await getGameInfoFromPlayers(players)

    res.send(payload)
})

app.listen(3000, ()=>{
    console.log("server running on port 3000")
})

