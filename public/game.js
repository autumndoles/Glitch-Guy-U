
'use strict';

// =====================================================
// GLITCH GUY ONLINE v0.6.0
// 10-level co-op campaign, 80 shards per level.
// =====================================================

// DOM
const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const W = canvas.width;
const H = canvas.height;

const hud = document.getElementById('hud');
const lobbyOverlay = document.getElementById('lobbyOverlay');
const connectPanel = document.getElementById('connectPanel');
const waitingPanel = document.getElementById('waitingPanel');
const gameOverlay = document.getElementById('gameOverlay');

const connectionStatus = document.getElementById('connectionStatus');
const playerNameInput = document.getElementById('playerName');
const roomCodeInput = document.getElementById('roomCodeInput');

const createRoomButton = document.getElementById('createRoomButton');
const joinRoomButton = document.getElementById('joinRoomButton');
const startRunButton = document.getElementById('startRunButton');
const nextLevelButton = document.getElementById('nextLevelButton');
const leaveRoomButton = document.getElementById('leaveRoomButton');
const gameAgainButton = document.getElementById('gameAgainButton');
const gameLeaveButton = document.getElementById('gameLeaveButton');

const lobbyStatus = document.getElementById('lobbyStatus');
const waitingStatus = document.getElementById('waitingStatus');
const playerList = document.getElementById('playerList');

const roomCodeDisplay = document.getElementById('roomCodeDisplay');
const roomCodeHud = document.getElementById('roomCodeHud');
const playerCount = document.getElementById('playerCount');
const waitingLevel = document.getElementById('waitingLevel');

const shardCount = document.getElementById('shardCount');
const timeDisplay = document.getElementById('timeDisplay');
const bestDisplay = document.getElementById('bestDisplay');
const areaName = document.getElementById('areaName');
const routeName = document.getElementById('routeName');
const checkpointStatus = document.getElementById('checkpointStatus');
const deathCount = document.getElementById('deathCount');
const levelDisplay = document.getElementById('levelDisplay');
const levelNameDisplay = document.getElementById('levelNameDisplay');

const completionEyebrow = document.getElementById('completionEyebrow');
const completionTitle = document.getElementById('completionTitle');
const completionText = document.getElementById('completionText');


// =====================================================
// NETWORK
// =====================================================

const socket = io();

let roomCode = null;
let roomHostId = null;
let isHost = false;

let roomPlayers = [];
let otherPlayers = new Map();

let serverOffset = 0;
let runStartedAt = null;
let runFinishedAt = null;

let finalCampaignLevel = false;
let pendingShards = new Set();

let moveSendTimer = 0;
let everConnected = false;


// =====================================================
// GAME CONFIGURATION
// =====================================================

const MAIN_ZONE_WIDTH = 1000;
const MAIN_ZONE_COUNT = 10;

const ALT_START = 5000;
const ALT_ZONE_WIDTH = 500;
const ALT_ZONE_COUNT = 10;

const WORLD_WIDTH = 10000;
const TOTAL_SHARDS = 80;

const BASE_GRAVITY = 1650;
const BASE_MOVE_SPEED = 315;
const BASE_JUMP_SPEED = 650;


// =====================================================
// LEVEL DEFINITIONS
// =====================================================

const LEVELS = [
  {
    name:'BROKEN CIRCUIT',
    accent:'#e200ff',
    top:'#160b26',
    bottom:'#090713'
  },
  {
    name:'NEON OVERLOAD',
    accent:'#ff3fba',
    top:'#200b2c',
    bottom:'#100719'
  },
  {
    name:'DATA CATACOMBS',
    accent:'#36f4ff',
    top:'#09202b',
    bottom:'#080e1c'
  },
  {
    name:'STATIC SKYLINE',
    accent:'#b45cff',
    top:'#1a1031',
    bottom:'#090b1b'
  },
  {
    name:'GLITCH HIGHWAY',
    accent:'#ff8b32',
    top:'#291226',
    bottom:'#100a1b'
  },
  {
    name:'PIXEL GRAVEYARD',
    accent:'#7dff87',
    top:'#0c241f',
    bottom:'#090e18'
  },
  {
    name:'CYBER RUINS',
    accent:'#ffdf54',
    top:'#29200e',
    bottom:'#100c17'
  },
  {
    name:'ERROR FIELDS',
    accent:'#ff496f',
    top:'#2a0e24',
    bottom:'#100819'
  },
  {
    name:'CORE REACTOR',
    accent:'#54baff',
    top:'#0c1930',
    bottom:'#080b19'
  },
  {
    name:'THE FINAL CACHE',
    accent:'#ff315f',
    top:'#2a0719',
    bottom:'#080610'
  }
];


// =====================================================
// GAME STATE
// =====================================================

let currentLevel = 1;
let state = 'lobby';

let cameraX = 0;
let elapsed = 0;
let deaths = 0;
let flash = 0;
let lastTime = 0;

let currentZone = 0;
let currentRoute = 'A';

let platforms = [];
let hazards = [];
let drones = [];
let collectibles = [];

let shards = new Set();
let keys = new Set();

let nextCheckpoint = 0;

let checkpoint = {
  x:70,
  y:455,
  name:'START'
};

let facing = 1;


// =====================================================
// AREA NAMES
// =====================================================

const mainZones = [
  {name:'BROKEN CIRCUIT',color:'#e200ff'},
  {name:'NEON FACTORY',color:'#ff3fba'},
  {name:'DATA CAVERNS',color:'#36f4ff'},
  {name:'STATIC SKYLINE',color:'#b45cff'},
  {name:'GLITCH HIGHWAY',color:'#ff8b32'},
  {name:'PIXEL GRAVEYARD',color:'#7dff87'},
  {name:'CYBER RUINS',color:'#ffdf54'},
  {name:'ERROR FIELDS',color:'#ff496f'},
  {name:'CORE REACTOR',color:'#54baff'},
  {name:'FINAL CACHE',color:'#e200ff'}
];

const altZones = [
  {name:'SKYLINE BYPASS',color:'#36f4ff'},
  {name:'VIOLET TUNNELS',color:'#ae6bff'},
  {name:'DATA BRIDGES',color:'#40ffda'},
  {name:'STATIC SPIRE',color:'#ff6ef0'},
  {name:'CYBER GARDENS',color:'#85ff8a'},
  {name:'OVERCLOCKED',color:'#ffad42'},
  {name:'NULL DISTRICT',color:'#7b8fff'},
  {name:'NEON DEPTHS',color:'#ff5baf'},
  {name:'THE FIREWALL',color:'#ff625f'},
  {name:'HIDDEN CACHE',color:'#e200ff'}
];

const checkpoints = [
  {trigger:2000,spawnX:2070,name:'CP 01'},
  {trigger:4000,spawnX:4070,name:'CP 02'},
  {trigger:6000,spawnX:6070,name:'CP 03'},
  {trigger:8000,spawnX:8070,name:'CP 04'}
];


// =====================================================
// PLAYER
// =====================================================

const player = {
  x:70,
  y:379,
  w:34,
  h:76,
  vx:0,
  vy:0,
  grounded:true,
  coyote:0,
  jumpQueue:0
};


// =====================================================
// CHARACTER ART
// =====================================================

const characterSVG = `
<svg xmlns="http://www.w3.org/2000/svg"
     width="63.50893"
     height="118"
     viewBox="0,0,63.50893,118">
  <g transform="translate(-208.5,-121)">
    <g fill="none"
       stroke="#e200ff"
       stroke-width="2"
       stroke-linecap="round"
       stroke-linejoin="miter">

      <path d="M270.5,150.70886c0,0 -9.67406,6.69214 -16.25143,9.27702c-3.88814,1.52802 -4.02605,6.44451 -7.67262,6.44451c-3.26278,0 -6.32535,-4.29181 -10.32306,-4.45662c-3.98266,-0.1642 -10.44807,1.19571 -10.44807,1.19571c0,0 -2.03508,-7.00714 -0.7928,-10.76006c0.58712,-1.77368 -8.51202,-6.48536 -8.51202,-6.48536l16.84662,-9.38953l-6.01833,-3.67539l10.28807,0.27272c0,0 9.02666,-11.13184 11.01021,-11.13184c6.03239,0 7.05202,12.42632 7.05202,12.42632z"/>

      <path d="M232.5,139v13"/>
      <path d="M246.5,139l-1,11"/>
      <path d="M241.5,158l14,-4"/>
      <path d="M246.5,166l-8,6l8,8l-9,10l7,9l-8,8l-7,4l4,10l-8,4l3,13"/>
      <path d="M209.5,198l11,-3l3,-11l21,-2l11,10l-5,11l11,4"/>
      <path d="M244.5,200l7,12l-9,7l4,17"/>

    </g>
  </g>
</svg>`;

const guyImage = new Image();

guyImage.src =
  'data:image/svg+xml;charset=utf-8,' +
  encodeURIComponent(characterSVG);


// =====================================================
// PERSONAL BESTS - SAVED PER LEVEL
// =====================================================

let bestTimes = loadBestTimes();

function loadBestTimes() {

  try {

    const parsed = JSON.parse(
      localStorage.getItem('glitchGuyLevelBestTimes') || '{}'
    );

    return parsed &&
      typeof parsed === 'object' &&
      !Array.isArray(parsed)
        ? parsed
        : {};

  } catch(error) {
    return {};
  }

}

function getBestTime(levelNumber = currentLevel) {

  const value = Number(bestTimes[levelNumber]);

  return Number.isFinite(value) && value > 0
    ? value
    : null;

}

function saveBestTime(levelNumber,seconds) {

  const previous = getBestTime(levelNumber);

  if(previous === null || seconds < previous) {

    bestTimes[levelNumber] = seconds;

    try {

      localStorage.setItem(
        'glitchGuyLevelBestTimes',
        JSON.stringify(bestTimes)
      );

    } catch(error) {
      // Local record storage is optional.
    }

  }

}

function formatTime(seconds) {

  const safe = Math.max(0,seconds || 0);

  const minutes = Math.floor(safe / 60);
  const secs = Math.floor(safe % 60);

  const hundredths = Math.floor(
    (safe-Math.floor(safe))*100
  );

  return (
    String(minutes).padStart(2,'0') +
    ':' +
    String(secs).padStart(2,'0') +
    '.' +
    String(hundredths).padStart(2,'0')
  );

}


// =====================================================
// LEVEL GENERATION
// =====================================================

function buildLevel(levelNumber) {

  platforms = [];
  hazards = [];
  drones = [];
  collectibles = [];

  let shardId = 0;

  const difficulty = (levelNumber-1)/9;

  // Difficulty rises throughout the campaign.
  // Final level has five groups of Main Route spikes.

  const mainSpikeCount = Math.min(
    5,
    2+Math.floor((levelNumber-1)/2)
  );

  const spikePositions = [
    260,
    650,
    350,
    790,
    935
  ];

  const spikeWidths = [
    55,
    52,
    38,
    42,
    36
  ];


  // ---------------------------------------------------
  // ROUTE A: MAIN CIRCUIT
  // ---------------------------------------------------

  for(let zone=0;zone<MAIN_ZONE_COUNT;zone++) {

    const x=zone*MAIN_ZONE_WIDTH;

    platforms.push(
      {x,y:455,w:420,h:110,zone,route:'main'},
      {x:x+560,y:455,w:440,h:110,zone,route:'main'},

      {x:x+395,y:400,w:205,h:22,zone,route:'main'},
      {x:x+675,y:380,w:155,h:22,zone,route:'main'},
      {x:x+830,y:415,w:120,h:22,zone,route:'main'}
    );

    // Increasing number of ground-level hazards.

    for(let i=0;i<mainSpikeCount;i++) {

      hazards.push({
        x:x+spikePositions[i],
        y:430,
        w:spikeWidths[i],
        h:25
      });

    }

    // Four shards per Main Circuit area.

    collectibles.push(
      {id:shardId++,x:x+130,y:416,zone,route:'main'},
      {id:shardId++,x:x+490,y:362,zone,route:'main'},
      {id:shardId++,x:x+750,y:342,zone,route:'main'},
      {id:shardId++,x:x+900,y:377,zone,route:'main'}
    );

  }


  // ---------------------------------------------------
  // SKYLINE BYPASS ENTRANCE
  // ---------------------------------------------------

  platforms.push(
    {x:4650,y:395,w:150,h:22,zone:4,route:'sky'},
    {x:4780,y:345,w:150,h:22,zone:4,route:'sky'},
    {x:4910,y:290,w:150,h:22,zone:0,route:'sky'}
  );


  // ---------------------------------------------------
  // ROUTE B: SKYLINE BYPASS
  // ---------------------------------------------------

  // Narrower platforms on later levels.

  const firstWidth = Math.round(
    180-difficulty*28
  );

  const secondWidth = Math.round(
    120-difficulty*18
  );

  const thirdWidth = Math.round(
    110-difficulty*15
  );

  // More drones appear as levels progress.

  const droneEvery =
    levelNumber<=2 ? 3 :
    levelNumber<=5 ? 2 :
    1;

  for(let zone=0;zone<ALT_ZONE_COUNT;zone++) {

    const x=ALT_START+zone*ALT_ZONE_WIDTH;

    platforms.push(
      {x,y:290,w:firstWidth,h:22,zone,route:'sky'},
      {x:x+220,y:245,w:secondWidth,h:22,zone,route:'sky'},
      {x:x+390,y:290,w:thirdWidth,h:22,zone,route:'sky'}
    );

    // Alternating hazards, with extra sections on later levels.

    if(
      zone%2===1 ||
      (levelNumber>=7 && zone%3===0)
    ) {

      hazards.push({
        x:x+105,
        y:265,
        w:Math.round(30+difficulty*8),
        h:25
      });

    }

    // Drone frequency and movement increase across the campaign.

    if(zone%droneEvery===0) {

      drones.push({
        x:x+190,
        y:215,
        w:Math.round(19+difficulty*4),
        h:Math.round(19+difficulty*4),
        ampX:8+difficulty*8,
        ampY:14+difficulty*14,
        speed:1.5+difficulty*1.2,
        phase:zone*1.37+levelNumber*.43
      });

    }

    // Four shards per Skyline Bypass section.

    collectibles.push(
      {id:shardId++,x:x+65,y:252,zone,route:'sky'},
      {id:shardId++,x:x+275,y:207,zone,route:'sky'},
      {id:shardId++,x:x+430,y:252,zone,route:'sky'},
      {id:shardId++,x:x+475,y:252,zone,route:'sky'}
    );

  }

  if(shardId!==TOTAL_SHARDS) {

    throw new Error(
      `Level generation error: expected 80 shards, got ${shardId}`
    );

  }

}


// =====================================================
// BACKGROUND PARTICLES
// =====================================================

const particles = Array.from({length:130},(_,i)=>({
  x:(i*173)%WORLD_WIDTH,
  y:(i*97)%H,
  size:1+(i%3),
  speed:.12+(i%5)*.035,
  phase:i*1.7
}));


// =====================================================
// HUD
// =====================================================

function updateLevelLabels() {

  const info=LEVELS[currentLevel-1];

  levelDisplay.textContent =
    `${String(currentLevel).padStart(2,'0')} / 10`;

  levelNameDisplay.textContent=info.name;

  waitingLevel.textContent =
    `LEVEL ${currentLevel} / 10 — ${info.name}`;

}

function updateHud() {

  shardCount.textContent =
    `${shards.size} / ${TOTAL_SHARDS}`;

  timeDisplay.textContent =
    formatTime(elapsed);

  const levelBest=getBestTime(currentLevel);

  bestDisplay.textContent =
    levelBest===null
      ? '--:--.--'
      : formatTime(levelBest);

  roomCodeHud.textContent =
    roomCode || '-----';

  playerCount.textContent =
    `${roomPlayers.length} / 8`;

  checkpointStatus.textContent =
    checkpoint.name;

  deathCount.textContent =
    deaths;

  updateLevelLabels();

  // Distinguish the elevated route from the lower route.

  const onSkyRoute =
    player.x>=ALT_START &&
    player.y+player.h<330;

  if(onSkyRoute) {

    currentRoute='B';

    currentZone=Math.min(
      ALT_ZONE_COUNT-1,
      Math.max(
        0,
        Math.floor((player.x-ALT_START)/ALT_ZONE_WIDTH)
      )
    );

    routeName.textContent='B';
    areaName.textContent=altZones[currentZone].name;

  } else {

    currentRoute='A';

    currentZone=Math.min(
      MAIN_ZONE_COUNT-1,
      Math.max(
        0,
        Math.floor(player.x/MAIN_ZONE_WIDTH)
      )
    );

    routeName.textContent='A';
    areaName.textContent=mainZones[currentZone].name;

  }

}


// =====================================================
// LOBBY HELPERS
// =====================================================

function setLobbyMessage(message) {
  lobbyStatus.textContent=message;
}

function setWaitingMessage(message) {
  waitingStatus.textContent=message;
}

function getPlayerName() {

  return playerNameInput.value
    .trim()
    .replace(/[<>]/g,'')
    .slice(0,16) || 'Glitch Guy';

}


function enterRoom(data) {

  roomCode=data.code;
  roomHostId=data.hostId;
  isHost=roomHostId===socket.id;

  roomPlayers=data.players || [];

  currentLevel=data.level || 1;

  shards=new Set(data.collected || []);

  serverOffset=(data.serverNow || Date.now())-Date.now();

  state='lobby';

  buildLevel(currentLevel);

  connectPanel.classList.add('hidden');
  waitingPanel.classList.remove('hidden');

  lobbyOverlay.classList.remove('hidden');
  hud.classList.add('hidden');

  gameOverlay.classList.add('hidden');

  roomCodeDisplay.textContent=roomCode;
  roomCodeHud.textContent=roomCode;

  updateLevelLabels();

  renderWaitingRoom();
  syncRemotePlayers(roomPlayers);

}


function renderWaitingRoom() {

  playerList.innerHTML='';

  isHost=roomHostId===socket.id;

  for(const p of roomPlayers) {

    const li=document.createElement('li');

    const dot=document.createElement('span');
    dot.className='player-dot';
    dot.style.backgroundColor=p.color;

    li.appendChild(dot);

    li.appendChild(
      document.createTextNode(p.name)
    );

    if(p.id===roomHostId) {

      const host=document.createElement('span');

      host.className='host-label';
      host.textContent='HOST';

      li.appendChild(host);

    }

    playerList.appendChild(li);

  }

  playerCount.textContent =
    `${roomPlayers.length} / 8`;

  updateLevelLabels();

  if(isHost) {

    startRunButton.classList.remove('hidden');

    startRunButton.textContent =
      `START LEVEL ${currentLevel}`;

    waitingStatus.textContent =
      'You are the host. Start the level when everyone is ready.';

  } else {

    startRunButton.classList.add('hidden');

    waitingStatus.textContent =
      'Waiting for the room host to start the level...';

  }

}


function syncRemotePlayers(list) {

  const active=new Set();

  for(const p of list) {

    if(p.id===socket.id) continue;

    active.add(p.id);

    let remote=otherPlayers.get(p.id);

    if(!remote) {

      remote={
        id:p.id,
        name:p.name,
        color:p.color,
        hue:p.hue,
        x:p.x,
        y:p.y,
        targetX:p.x,
        targetY:p.y,
        facing:p.facing || 1
      };

      otherPlayers.set(p.id,remote);

    } else {

      remote.name=p.name;
      remote.color=p.color;
      remote.hue=p.hue;

      remote.targetX=p.x;
      remote.targetY=p.y;

      remote.facing=p.facing || 1;

    }

  }

  for(const id of otherPlayers.keys()) {

    if(!active.has(id)) {
      otherPlayers.delete(id);
    }

  }

}


function returnToLobby(message) {

  roomCode=null;
  roomHostId=null;

  roomPlayers=[];

  isHost=false;

  otherPlayers.clear();

  pendingShards.clear();
  shards.clear();

  runStartedAt=null;
  runFinishedAt=null;

  finalCampaignLevel=false;

  currentLevel=1;

  buildLevel(currentLevel);

  state='lobby';

  keys.clear();

  gameOverlay.classList.add('hidden');
  waitingPanel.classList.add('hidden');

  connectPanel.classList.remove('hidden');

  lobbyOverlay.classList.remove('hidden');
  hud.classList.add('hidden');

  setLobbyMessage(message);

}


function createRoom() {

  if(!socket.connected) {
    return setLobbyMessage('Not connected to the server.');
  }

  setLobbyMessage('Creating room...');

  socket.emit(
    'room:create',
    {name:getPlayerName()},
    response=>{

      if(!response || !response.ok) {

        setLobbyMessage(
          response?.message || 'Could not create room.'
        );

        return;

      }

      enterRoom(response);

    }
  );

}


function joinRoom() {

  if(!socket.connected) {
    return setLobbyMessage('Not connected to the server.');
  }

  const code=roomCodeInput.value.trim().toUpperCase();

  if(code.length!==5) {
    return setLobbyMessage('Enter a five-character room code.');
  }

  setLobbyMessage('Joining room...');

  socket.emit(
    'room:join',
    {
      code,
      name:getPlayerName()
    },
    response=>{

      if(!response || !response.ok) {

        setLobbyMessage(
          response?.message || 'Could not join room.'
        );

        return;

      }

      enterRoom(response);

    }
  );

}


function leaveRoom() {

  if(!roomCode) {

    returnToLobby(
      'Create or join a room to play.'
    );

    return;

  }

  socket.emit('room:leave',{},()=>{

    returnToLobby(
      'You left the room. Create or join another one.'
    );

  });

}


function requestStartRun() {

  if(!isHost) return;

  socket.emit('run:start',{},response=>{

    if(!response || !response.ok) {

      completionText.textContent =
        response?.message || 'Could not start the level.';

    }

  });

}


function requestNextLevel() {

  if(!isHost) return;

  socket.emit('level:next',{},response=>{

    if(!response || !response.ok) {

      completionText.textContent =
        response?.message || 'Could not advance to the next level.';

    }

  });

}


// =====================================================
// SOCKET CONNECTION EVENTS
// =====================================================

socket.on('connect',()=>{

  connectionStatus.textContent='ONLINE // CONNECTED';

  if(everConnected && roomCode) {

    returnToLobby(
      'Connection restored. Please create or rejoin a room.'
    );

  } else if(!roomCode) {

    setLobbyMessage(
      'Connected! Create a room or join a friend.'
    );

  }

  everConnected=true;

});


socket.on('disconnect',()=>{

  connectionStatus.textContent='OFFLINE // DISCONNECTED';

  setLobbyMessage(
    'Lost connection to the server. Reconnecting...'
  );

});


socket.on('connect_error',error=>{

  connectionStatus.textContent='CONNECTION ERROR';

  setLobbyMessage(
    'Could not connect. Check the Render deployment.'
  );

  console.error(error);

});


socket.on('room:players',data=>{

  if(!roomCode || data.code!==roomCode) return;

  roomPlayers=data.players || [];

  roomHostId=data.hostId;

  currentLevel=data.level || currentLevel;

  isHost=roomHostId===socket.id;

  syncRemotePlayers(roomPlayers);

  playerCount.textContent =
    `${roomPlayers.length} / 8`;

  updateLevelLabels();

  if(state==='lobby') {
    renderWaitingRoom();
  }

  if(state==='won') {
    updateCompletionButtons();
  }

});


socket.on('player:moved',data=>{

  if(data.id===socket.id) return;

  let remote=otherPlayers.get(data.id);

  if(!remote) {

    remote={
      id:data.id,
      name:'Player',
      color:'#36f4ff',
      hue:150,
      x:data.x,
      y:data.y,
      targetX:data.x,
      targetY:data.y,
      facing:data.facing
    };

    otherPlayers.set(data.id,remote);

  }

  remote.targetX=data.x;
  remote.targetY=data.y;
  remote.facing=data.facing;

});


socket.on('shard:collected',data=>{

  const id=Number(data.shardId);

  if(!Number.isInteger(id)) return;

  shards.add(id);

  pendingShards.delete(id);

  updateHud();

});


// =====================================================
// STARTED LEVEL EVENT
// =====================================================

socket.on('run:started',data=>{

  serverOffset=data.serverNow-Date.now();

  runStartedAt=data.startedAt;
  runFinishedAt=null;

  elapsed=0;

  currentLevel=data.level || currentLevel;

  finalCampaignLevel=false;

  shards=new Set(data.collected || []);

  pendingShards.clear();

  deaths=0;
  flash=0;

  nextCheckpoint=0;

  checkpoint={
    x:70,
    y:455,
    name:'START'
  };

  roomPlayers=data.players || roomPlayers;

  const me=roomPlayers.find(p=>p.id===socket.id);

  player.x=me ? me.x : 70;
  player.y=me ? me.y : 379;

  player.vx=0;
  player.vy=0;

  player.grounded=true;
  player.coyote=0;
  player.jumpQueue=0;

  facing=1;

  cameraX=0;
  moveSendTimer=0;

  buildLevel(currentLevel);

  syncRemotePlayers(roomPlayers);

  state='playing';

  lobbyOverlay.classList.add('hidden');
  gameOverlay.classList.add('hidden');

  hud.classList.remove('hidden');

  updateLevelLabels();
  updateHud();

});


// =====================================================
// FINISHED LEVEL EVENT
// =====================================================

socket.on('run:finished',data=>{

  serverOffset=data.serverNow-Date.now();

  runFinishedAt=data.finishedAt;

  elapsed=data.elapsed;

  currentLevel=data.level || currentLevel;

  finalCampaignLevel=Boolean(data.finalLevel);

  state='won';

  saveBestTime(currentLevel,elapsed);

  showWin();

});


// =====================================================
// LOBBY BUTTONS
// =====================================================

createRoomButton.addEventListener('click',createRoom);
joinRoomButton.addEventListener('click',joinRoom);

startRunButton.addEventListener('click',requestStartRun);
nextLevelButton.addEventListener('click',requestNextLevel);

leaveRoomButton.addEventListener('click',leaveRoom);
gameLeaveButton.addEventListener('click',leaveRoom);

gameAgainButton.addEventListener('click',requestStartRun);


roomCodeInput.addEventListener('input',()=>{

  roomCodeInput.value=
    roomCodeInput.value
      .toUpperCase()
      .replace(/[^A-Z0-9]/g,'')
      .slice(0,5);

});


roomCodeInput.addEventListener('keydown',e=>{

  if(e.key==='Enter') {
    joinRoom();
  }

});


// =====================================================
// SPEEDRUN TIMER
// =====================================================

function updateTimer() {

  if(runStartedAt===null) return;

  const end=
    runFinishedAt!==null
      ?runFinishedAt
      :Date.now()+serverOffset;

  elapsed=Math.max(
    0,
    (end-runStartedAt)/1000
  );

}


// =====================================================
// LEVEL COMPLETION SCREEN
// =====================================================

let completionBaseText='';

function showWin() {

  state='won';

  saveBestTime(currentLevel,elapsed);

  gameOverlay.classList.remove('hidden');

  hud.classList.remove('hidden');

  if(finalCampaignLevel) {

    completionEyebrow.textContent=
      'CAMPAIGN COMPLETE // 10 OF 10';

    completionTitle.innerHTML=
      'GLITCH GUY<br>CHAMPION';

    completionBaseText=
      `Your team cleared all ten levels and collected all 800 data shards! `+
      `Final level time: ${formatTime(elapsed)}. `+
      `Level 10 best: ${formatTime(getBestTime(currentLevel))}.`;

  } else {

    completionEyebrow.textContent=
      `LEVEL ${currentLevel} COMPLETE // ${currentLevel} OF 10`;

    completionTitle.innerHTML=
      'LEVEL<br>CLEARED';

    completionBaseText=
      `${LEVELS[currentLevel-1].name} is complete! `+
      `Your team collected all 80 shards in ${formatTime(elapsed)}. `+
      `Level best: ${formatTime(getBestTime(currentLevel))}. `+
      `Get ready for the next level.`;

  }

  updateCompletionButtons();
  updateHud();

}


function updateCompletionButtons() {

  isHost=roomHostId===socket.id;

  nextLevelButton.classList.toggle(
    'hidden',
    !isHost || finalCampaignLevel
  );

  gameAgainButton.classList.toggle(
    'hidden',
    !isHost
  );

  nextLevelButton.textContent=
    `NEXT LEVEL (${Math.min(10,currentLevel+1)}/10)`;

  gameAgainButton.textContent='REPLAY LEVEL';

  completionText.textContent=
    completionBaseText+
    (isHost ? '' : ' Waiting for the room host to continue.');

}


// =====================================================
// INITIAL LEVEL
// =====================================================

buildLevel(currentLevel);


// =====================================================
// BACKGROUND PARTICLES
// =====================================================

const particles=Array.from(
  {length:130},
  (_,i)=>({
    x:(i*173)%WORLD_WIDTH,
    y:(i*97)%H,
    size:1+(i%3),
    speed:.12+(i%5)*.035,
    phase:i*1.7
  })
);


// =====================================================
// HUD
// =====================================================

function updateHud() {

  shardCount.textContent=
    `${shards.size} / ${TOTAL_SHARDS}`;

  timeDisplay.textContent=
    formatTime(elapsed);

  const levelBest=getBestTime(currentLevel);

  bestDisplay.textContent=
    levelBest===null
      ?'--:--.--'
      :formatTime(levelBest);

  roomCodeHud.textContent=
    roomCode || '-----';

  playerCount.textContent=
    `${roomPlayers.length} / 8`;

  checkpointStatus.textContent=
    checkpoint.name;

  deathCount.textContent=
    deaths;

  levelDisplay.textContent=
    `${String(currentLevel).padStart(2,'0')} / 10`;

  levelNameDisplay.textContent=
    LEVELS[currentLevel-1].name;

  const onSkyRoute=
    player.x>=ALT_START &&
    player.y+player.h<330;

  if(onSkyRoute) {

    currentRoute='B';

    currentZone=Math.min(
      ALT_ZONE_COUNT-1,
      Math.max(
        0,
        Math.floor((player.x-ALT_START)/ALT_ZONE_WIDTH)
      )
    );

    routeName.textContent='B';
    areaName.textContent=altZones[currentZone].name;

  } else {

    currentRoute='A';

    currentZone=Math.min(
      MAIN_ZONE_COUNT-1,
      Math.max(
        0,
        Math.floor(player.x/MAIN_ZONE_WIDTH)
      )
    );

    routeName.textContent='A';
    areaName.textContent=mainZones[currentZone].name;

  }

}


// =====================================================
// COLLISION
// =====================================================

function overlaps(a,b) {

  return (
    a.x<b.x+b.w &&
    a.x+a.w>b.x &&
    a.y<b.y+b.h &&
    a.y+a.h>b.y
  );

}


function getDroneRect(drone) {

  const t=elapsed*drone.speed+drone.phase;

  return {
    x:drone.x+Math.sin(t)*drone.ampX,
    y:drone.y+Math.cos(t*1.15)*drone.ampY,
    w:drone.w,
    h:drone.h
  };

}


// =====================================================
// RESPAWN
// =====================================================

function respawn() {

  deaths++;

  player.x=checkpoint.x;
  player.y=checkpoint.y-player.h;

  player.vx=0;
  player.vy=0;

  player.grounded=true;
  player.coyote=0;
  player.jumpQueue=0;

  flash=.4;

  // Shards and timer remain unchanged.

  updateHud();

}


// =====================================================
// SEND PLAYER MOVEMENT
// =====================================================

function sendMovement() {

  if(
    !socket.connected ||
    !roomCode ||
    state!=='playing'
  ) {
    return;
  }

  socket.emit('player:move',{
    x:player.x,
    y:player.y,
    facing,
    grounded:player.grounded
  });

}


// =====================================================
// PHYSICS UPDATE
// =====================================================

function update(dt) {

  if(state!=='playing') return;

  updateTimer();

  if(flash>0) flash-=dt;

  const left=
    keys.has('ArrowLeft')||
    keys.has('KeyA');

  const right=
    keys.has('ArrowRight')||
    keys.has('KeyD');

  const direction=
    (right?1:0)-(left?1:0);

  player.vx=direction*BASE_MOVE_SPEED;

  if(direction!==0) facing=direction;


  // Smooth remote player movement.

  for(const remote of otherPlayers.values()) {

    remote.x+=
      (remote.targetX-remote.x)*Math.min(1,dt*14);

    remote.y+=
      (remote.targetY-remote.y)*Math.min(1,dt*14);

  }


  // Jump buffering.

  if(player.jumpQueue>0)
    player.jumpQueue-=dt;


  // Coyote time.

  if(player.grounded)
    player.coyote=.11;
  else
    player.coyote=Math.max(0,player.coyote-dt);


  // Physics increases slightly with each level.

  const difficulty=(currentLevel-1)/9;

  const gravity=
    BASE_GRAVITY+difficulty*90;

  const jumpPower=
    BASE_JUMP_SPEED-difficulty*12;


  // Jump.

  if(
    player.jumpQueue>0&&
    (player.grounded||player.coyote>0)
  ) {

    player.vy=-jumpPower;

    player.grounded=false;
    player.coyote=0;
    player.jumpQueue=0;

  }


  // ---------------------------------------------------
  // HORIZONTAL MOVEMENT
  // ---------------------------------------------------

  // One-way platforms do not block horizontal movement.

  player.x+=player.vx*dt;

  player.x=Math.max(
    0,
    Math.min(WORLD_WIDTH-player.w,player.x)
  );


  // ---------------------------------------------------
  // VERTICAL MOVEMENT
  // ---------------------------------------------------

  const previousBottom=player.y+player.h;

  player.vy=Math.min(
    1100,
    player.vy+gravity*dt
  );

  player.y+=player.vy*dt;

  player.grounded=false;

  // One-way platform collision.
  // The player lands while falling but can pass upward.

  for(const p of platforms) {

    const horizontal=
      player.x+player.w>p.x+2&&
      player.x<p.x+p.w-2;

    if(!horizontal) continue;

    if(
      player.vy>=0&&
      previousBottom<=p.y+8&&
      player.y+player.h>=p.y
    ) {

      player.y=p.y-player.h;
      player.vy=0;
      player.grounded=true;

    }

  }


  // ---------------------------------------------------
  // FALLING
  // ---------------------------------------------------

  if(player.y>H+100) {

    respawn();
    sendMovement();

    return;

  }


  // ---------------------------------------------------
  // SPIKE COLLISION
  // ---------------------------------------------------

  for(const h of hazards) {

    if(
      overlaps(player,{
        x:h.x+4,
        y:h.y+7,
        w:h.w-8,
        h:h.h-7
      })
    ) {

      respawn();
      sendMovement();

      return;

    }

  }


  // ---------------------------------------------------
  // GLITCH DRONE COLLISION
  // ---------------------------------------------------

  for(const drone of drones) {

    const rect=getDroneRect(drone);

    if(
      overlaps(player,{
        x:rect.x+2,
        y:rect.y+2,
        w:rect.w-4,
        h:rect.h-4
      })
    ) {

      respawn();
      sendMovement();

      return;

    }

  }


  // ---------------------------------------------------
  // SHARED DATA SHARDS
  // ---------------------------------------------------

  for(const item of collectibles) {

    if(shards.has(item.id)) continue;

    if(pendingShards.has(item.id)) continue;

    const dx=
      player.x+player.w/2-item.x;

    const dy=
      player.y+player.h/2-item.y;

    if(
      Math.hypot(dx,dy)<40&&
      socket.connected
    ) {

      pendingShards.add(item.id);

      socket.emit(
        'shard:collect',
        {shardId:item.id},
        response=>{

          if(response?.ok) {

            pendingShards.delete(item.id);

            if(response.alreadyCollected) {
              shards.add(item.id);
            }

            updateHud();

          } else {

            pendingShards.delete(item.id);

          }

        }
      );

    }

  }


  // ---------------------------------------------------
  // CHECKPOINTS
  // ---------------------------------------------------

  while(
    nextCheckpoint<checkpoints.length&&
    player.x>=checkpoints[nextCheckpoint].trigger
  ) {

    const cp=checkpoints[nextCheckpoint];

    checkpoint={
      x:cp.spawnX,
      y:455,
      name:cp.name
    };

    nextCheckpoint++;

  }


  // ---------------------------------------------------
  // CAMERA
  // ---------------------------------------------------

  const targetCamera=Math.max(
    0,
    Math.min(
      WORLD_WIDTH-W,
      player.x-W*.37
    )
  );

  cameraX+=
    (targetCamera-cameraX)*Math.min(1,dt*7);


  // ---------------------------------------------------
  // NETWORK MOVEMENT
  // ---------------------------------------------------

  moveSendTimer+=dt;

  if(moveSendTimer>=.05) {

    moveSendTimer=0;

    sendMovement();

  }

  updateHud();

}


// =====================================================
// BACKGROUND
// =====================================================

function drawBackground() {

  const theme=LEVELS[currentLevel-1];

  const sky=ctx.createLinearGradient(0,0,0,H);

  sky.addColorStop(0,theme.top);
  sky.addColorStop(.62,'#0c1024');
  sky.addColorStop(1,theme.bottom);

  ctx.fillStyle=sky;
  ctx.fillRect(0,0,W,H);


  // Buildings.

  for(let i=0;i<30;i++) {

    const x=
      ((i*91-cameraX*.22)%(W+110)+W+110)%(W+110)-55;

    const height=60+(i*47)%135;

    ctx.fillStyle=
      i%3===0?'#17122c':'#100e23';

    ctx.fillRect(
      x,
      H-height-38,
      48,
      height
    );

    ctx.fillStyle=theme.accent;
    ctx.globalAlpha=.12;

    for(
      let wy=H-height-24;
      wy<H-52;
      wy+=18
    ) {

      if((i+wy)%3!==0)
        ctx.fillRect(x+10,wy,3,5);

    }

    ctx.globalAlpha=1;

  }


  // Grid.

  ctx.save();

  ctx.strokeStyle='#4b2a65';
  ctx.globalAlpha=.22;
  ctx.lineWidth=1;

  const gridOffset=-(cameraX*.48)%48;

  for(let x=gridOffset;x<W;x+=48) {

    ctx.beginPath();
    ctx.moveTo(x,0);
    ctx.lineTo(x,H);
    ctx.stroke();

  }

  for(let y=30;y<H;y+=48) {

    ctx.beginPath();
    ctx.moveTo(0,y);
    ctx.lineTo(W,y);
    ctx.stroke();

  }

  ctx.restore();


  // Floating pixels.

  for(const p of particles) {

    const x=
      (p.x-cameraX*p.speed+W*4)%(W+20);

    const y=
      (p.y+Math.sin(elapsed*1.2+p.phase)*9)%H;

    ctx.fillStyle=
      p.size===3?theme.accent:'#54eafa';

    ctx.globalAlpha=.22+(p.size*.08);

    ctx.fillRect(x,y,p.size,p.size);

  }

  ctx.globalAlpha=1;


  // Scanlines.

  ctx.fillStyle='#fff';
  ctx.globalAlpha=.025;

  for(let y=0;y<H;y+=4)
    ctx.fillRect(0,y,W,1);

  ctx.globalAlpha=1;

}


// =====================================================
// AREA MARKERS
// =====================================================

function drawRouteMarkers() {

  // Main Circuit.

  for(let i=0;i<MAIN_ZONE_COUNT;i++) {

    const x=i*MAIN_ZONE_WIDTH-cameraX;

    if(x<-200||x>W+100) continue;

    const zone=mainZones[i];

    ctx.save();

    ctx.globalAlpha=.45;
    ctx.strokeStyle=zone.color;

    ctx.setLineDash([6,10]);

    ctx.beginPath();
    ctx.moveTo(x+12,145);
    ctx.lineTo(x+12,H-35);
    ctx.stroke();

    ctx.setLineDash([]);

    ctx.globalAlpha=.7;
    ctx.fillStyle=zone.color;
    ctx.font='bold 11px monospace';
    ctx.textAlign='left';

    ctx.fillText(
      `A-${String(i+1).padStart(2,'0')}`,
      x+30,
      105
    );

    ctx.fillStyle='#c5b3d5';
    ctx.font='11px monospace';

    ctx.fillText(zone.name,x+30,122);

    ctx.restore();

  }


  // Skyline Bypass.

  for(let i=0;i<ALT_ZONE_COUNT;i++) {

    const x=
      ALT_START+i*ALT_ZONE_WIDTH-cameraX;

    if(x<-200||x>W+100) continue;

    const zone=altZones[i];

    ctx.save();

    ctx.globalAlpha=.6;
    ctx.fillStyle=zone.color;
    ctx.font='bold 9px monospace';
    ctx.textAlign='left';

    ctx.fillText(
      `B-${String(i+1).padStart(2,'0')} // ${zone.name}`,
      x+12,
      182
    );

    ctx.restore();

  }


  // Route B entrance.

  const entranceX=4670-cameraX;

  if(entranceX>-180&&entranceX<W+100) {

    ctx.save();

    ctx.fillStyle='#36f4ff';
    ctx.shadowColor='#36f4ff';
    ctx.shadowBlur=12;
    ctx.font='bold 13px monospace';
    ctx.textAlign='left';

    ctx.fillText(
      'ROUTE B -> SKYLINE BYPASS',
      entranceX,
      300
    );

    ctx.restore();

  }

}


// =====================================================
// PLATFORMS
// =====================================================

function drawPlatforms() {

  for(const p of platforms) {

    const x=p.x-cameraX;

    if(x+p.w<-20||x>W+20) continue;

    const zoneList=
      p.route==='sky'?altZones:mainZones;

    const accent=zoneList[p.zone].color;

    ctx.fillStyle='#171329';

    ctx.fillRect(x,p.y,p.w,p.h);

    ctx.fillStyle='#332047';

    ctx.fillRect(x,p.y,p.w,5);

    ctx.strokeStyle=accent;
    ctx.globalAlpha=.75;
    ctx.lineWidth=1;

    ctx.strokeRect(
      x+.5,
      p.y+.5,
      p.w-1,
      p.h-1
    );

    ctx.globalAlpha=.75;
    ctx.fillStyle=accent;

    for(let n=12;n<p.w-8;n+=34)
      ctx.fillRect(x+n,p.y+13,8,2);

    ctx.globalAlpha=1;
    ctx.fillStyle='#2b1b3e';

    for(let n=8;n<p.w-5;n+=23)
      ctx.fillRect(x+n,p.y+25,3,4);

  }

}


// =====================================================
// SPIKES
// =====================================================

function drawHazards() {

  for(const h of hazards) {

    const x=h.x-cameraX;

    if(x+h.w<-20||x>W+20) continue;

    const count=Math.max(
      2,
      Math.floor(h.w/18)
    );

    ctx.save();

    ctx.shadowColor='#ff376b';
    ctx.shadowBlur=12;

    ctx.fillStyle='#ff376b';
    ctx.strokeStyle='#ff9ab4';
    ctx.lineWidth=1;

    ctx.beginPath();

    for(let i=0;i<count;i++) {

      const sx=x+i*(h.w/count);
      const sw=h.w/count;

      if(i===0)
        ctx.moveTo(sx,h.y+h.h);

      ctx.lineTo(sx+sw*.5,h.y);
      ctx.lineTo(sx+sw,h.y+h.h);

    }

    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    ctx.restore();

  }

}


// =====================================================
// DRONES
// =====================================================

function drawDrones() {

  for(const drone of drones) {

    const t=elapsed*drone.speed+drone.phase;

    const x=
      drone.x+Math.sin(t)*drone.ampX-cameraX;

    const y=
      drone.y+Math.cos(t*1.15)*drone.ampY;

    if(x+drone.w<-30||x>W+30) continue;

    ctx.save();

    ctx.translate(
      x+drone.w/2,
      y+drone.h/2
    );

    ctx.rotate(elapsed*2.5+drone.phase);

    ctx.shadowColor='#ff315f';
    ctx.shadowBlur=18;

    ctx.fillStyle='#ff315f';
    ctx.strokeStyle='#ffd4e0';
    ctx.lineWidth=1.5;

    ctx.beginPath();

    ctx.moveTo(0,-drone.h*.7);
    ctx.lineTo(drone.w*.65,0);
    ctx.lineTo(0,drone.h*.7);
    ctx.lineTo(-drone.w*.65,0);

    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle='#fff';
    ctx.fillRect(-3,-3,6,6);

    ctx.restore();

  }

}


// =====================================================
// CHECKPOINTS
// =====================================================

function drawCheckpoints() {

  for(let i=0;i<checkpoints.length;i++) {

    const cp=checkpoints[i];
    const x=cp.trigger-cameraX;

    if(x<-30||x>W+30) continue;

    const activated=nextCheckpoint>i;

    const color=
      activated?'#36f4ff':'#74428c';

    ctx.save();

    ctx.shadowColor=color;
    ctx.shadowBlur=activated?16:4;

    ctx.fillStyle='#24152f';

    ctx.fillRect(x-7,355,14,100);

    ctx.strokeStyle=color;
    ctx.lineWidth=2;

    ctx.strokeRect(x-7,355,14,100);

    ctx.fillStyle=color;

    ctx.beginPath();
    ctx.arc(x,350,9,0,Math.PI*2);
    ctx.fill();

    ctx.restore();

    ctx.fillStyle='#c6b5d7';
    ctx.textAlign='center';
    ctx.font='9px monospace';

    ctx.fillText(cp.name,x,337);

  }

}


// =====================================================
// DATA SHARDS
// =====================================================

function drawCollectibles() {

  for(const item of collectibles) {

    if(shards.has(item.id)) continue;

    const x=item.x-cameraX;

    const y=
      item.y+Math.sin(elapsed*3+item.id)*5;

    const accent=
      item.route==='sky'
        ?altZones[item.zone].color
        :mainZones[item.zone].color;

    ctx.save();

    ctx.translate(x,y);

    ctx.rotate(
      Math.sin(elapsed*2+item.id)*.12
    );

    ctx.shadowColor=accent;
    ctx.shadowBlur=20;

    ctx.fillStyle=accent;
    ctx.strokeStyle='#fff';
    ctx.lineWidth=1;

    ctx.beginPath();

    ctx.moveTo(0,-14);
    ctx.lineTo(11,0);
    ctx.lineTo(0,14);
    ctx.lineTo(-11,0);

    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle='#fff';

    ctx.fillRect(-2,-6,4,12);
    ctx.fillRect(-5,-2,10,4);

    ctx.restore();

  }

}


// =====================================================
// REMOTE PLAYERS
// =====================================================

function drawRemotePlayers() {

  for(const remote of otherPlayers.values()) {

    const x=remote.x-cameraX;
    const y=remote.y;

    if(x<-100||x>W+100) continue;

    ctx.save();

    ctx.globalAlpha=.85;

    ctx.shadowColor=remote.color;
    ctx.shadowBlur=15;

    ctx.filter=
      `hue-rotate(${remote.hue}deg) saturate(1.7)`;

    if(guyImage.complete&&guyImage.naturalWidth) {

      ctx.drawImage(
        guyImage,
        x-5.5,
        y-7,
        45,
        84
      );

    }

    ctx.filter='none';
    ctx.shadowBlur=0;
    ctx.globalAlpha=1;

    ctx.fillStyle=remote.color;
    ctx.font='bold 10px monospace';
    ctx.textAlign='center';

    ctx.fillText(
      remote.name,
      x+17,
      y-13
    );

    ctx.restore();

  }

}


// =====================================================
// LOCAL PLAYER
// =====================================================

function drawLocalPlayer() {

  const x=player.x-cameraX-5.5;
  const y=player.y-7;

  ctx.save();

  if(
    flash>0&&
    Math.floor(elapsed*38)%2===0
  ) {
    ctx.globalAlpha=.4;
  }

  ctx.shadowColor='#e200ff';
  ctx.shadowBlur=17;

  if(guyImage.complete&&guyImage.naturalWidth) {

    ctx.drawImage(
      guyImage,
      x,
      y,
      45,
      84
    );

  } else {

    ctx.strokeStyle='#e200ff';
    ctx.lineWidth=3;

    ctx.strokeRect(
      x+8,
      y+8,
      38,
      83
    );

  }

  ctx.restore();

}


// =====================================================
// END OF ROUTE
// =====================================================

function drawEndMarker() {

  const x=WORLD_WIDTH-25-cameraX;

  if(x<-100||x>W+100) return;

  ctx.save();

  ctx.fillStyle='#171329';
  ctx.strokeStyle='#e200ff';
  ctx.lineWidth=2;

  ctx.fillRect(x,345,25,110);
  ctx.strokeRect(x,345,25,110);

  ctx.fillStyle='#e200ff';
  ctx.font='bold 10px monospace';
  ctx.textAlign='right';

  ctx.fillText('END OF ROUTE',x-12,330);

  ctx.fillStyle='#aaa0bd';
  ctx.font='9px monospace';

  ctx.fillText(
    `${TOTAL_SHARDS-shards.size} SHARDS REMAIN`,
    x-12,
    345
  );

  ctx.restore();

}


// =====================================================
// RENDER
// =====================================================

function draw() {

  drawBackground();
  drawRouteMarkers();

  drawPlatforms();
  drawCheckpoints();

  drawHazards();
  drawDrones();
  drawCollectibles();

  drawRemotePlayers();
  drawLocalPlayer();

  drawEndMarker();


  // Level and shard counter.

  ctx.fillStyle='#a28caf';
  ctx.font='11px monospace';
  ctx.textAlign='left';

  ctx.fillText(
    `LEVEL ${currentLevel}/10 // DATA ${shards.size}/${TOTAL_SHARDS}`,
    18,
    H-18
  );


  // Progress bar.

  ctx.fillStyle='#24162f';

  ctx.fillRect(
    W-174,
    H-25,
    150,
    5
  );

  ctx.fillStyle=LEVELS[currentLevel-1].accent;

  ctx.fillRect(
    W-174,
    H-25,
    150*(player.x/WORLD_WIDTH),
    5
  );


  // Damage flash.

  if(flash>0) {

    ctx.fillStyle=
      `rgba(226,0,255,${Math.min(.12,flash*.35)})`;

    ctx.fillRect(0,0,W,H);

  }

}


// =====================================================
// KEYBOARD INPUT
// =====================================================

function pressKey(code) {

  if(state!=='playing') return;

  keys.add(code);

  if(
    code==='Space'||
    code==='ArrowUp'||
    code==='KeyW'
  ) {

    player.jumpQueue=.14;

  }

}

function releaseKey(code) {
  keys.delete(code);
}


window.addEventListener('keydown',e=>{

  const gameKeys=[
    'ArrowLeft',
    'ArrowRight',
    'ArrowUp',
    'Space',
    'KeyA',
    'KeyD',
    'KeyW',
    'KeyR'
  ];

  if(gameKeys.includes(e.code))
    e.preventDefault();

  // Host can restart the shared level.

  if(e.code==='KeyR'&&state==='playing') {

    if(isHost) {
      requestStartRun();
    }

    return;

  }

  if(!keys.has(e.code))
    pressKey(e.code);

});


window.addEventListener('keyup',e=>{
  releaseKey(e.code);
});

window.addEventListener('blur',()=>{
  keys.clear();
});


// =====================================================
// MOBILE CONTROLS
// =====================================================

document.querySelectorAll(
  '.mobile-controls button'
).forEach(button=>{

  const code=button.dataset.key;

  button.addEventListener('pointerdown',e=>{

    e.preventDefault();

    button.setPointerCapture(e.pointerId);

    pressKey(code);

  });

  button.addEventListener('pointerup',()=>{
    releaseKey(code);
  });

  button.addEventListener('pointercancel',()=>{
    releaseKey(code);
  });

  button.addEventListener('lostpointercapture',()=>{
    releaseKey(code);
  });

});


// =====================================================
// MAIN LOOP
// =====================================================

function frame(now) {

  const dt=Math.min(
    .033,
    (now-lastTime)/1000||0
  );

  lastTime=now;

  update(dt);
  draw();

  requestAnimationFrame(frame);

}


// =====================================================
// INITIALIZATION
// =====================================================

updateHud();

requestAnimationFrame(frame);

