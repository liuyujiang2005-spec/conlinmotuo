// 浏览器原型用的逻辑入口: npm run build:sim 打包成 prototype/sim.js(全局 JMSim)。
// 逻辑都在 assets/scripts/ 里(Cocos 工程同一份), 这里只是把要用的东西导出来。
export * from '../assets/scripts/sim';
export { mountAnimal } from '../assets/scripts/Animals';
export * from '../assets/scripts/config';
export * from '../assets/scripts/art';
export * from '../assets/scripts/rig';
export * from '../assets/scripts/boarGait';
export * from '../assets/scripts/rideCamera';
export * from '../assets/scripts/rideInput';
export * from '../assets/scripts/rideAudio';
export * from '../assets/scripts/webRideAudio';
export * from '../assets/scripts/rollingStone';
export * from '../assets/scripts/rideHud';
export * from '../assets/scripts/ridePose';
export * from '../assets/scripts/actorStage';
export * from '../assets/scripts/garageArt';
export * from '../assets/scripts/scenery';
export { drawBambooBridges, drawBridgeVines } from '../assets/scripts/bambooBridge';
export { drawTrailRamp } from '../assets/scripts/trailRamp';
export * from '../assets/scripts/trailDebris';
export { drawCutbank } from '../assets/scripts/trailStrata';
export * from '../assets/scripts/i18n';
export {
    Chaser,
    OBSTACLES,
    VINE_CLEARANCE,
    RIDER_HEIGHT,
    MAP_STEP,
    BASE_SLOPE,
    createMap,
    mapEnsure,
    mapGroundY,
    mapGroundSlope,
    mapGapAt,
    hazardSpacing,
    tierIndexForDistance,
    zoneAt,
    ZONES,
    BOAR_SPEED,
    BOAR_TRIGGER_PX,
    newWallet,
    restoreWallet,
    buyBike,
    buyCosmetic,
    claimDailyLogin,
    todayString,
} from '../assets/scripts/core';

export { CanvasResolution } from './resolution';

export { BikeTrials, TRIAL_KEY } from '../assets/scripts/bikeTrials';
export * from '../assets/scripts/dailyChallenges';

export { WalletPersistence } from '../assets/scripts/walletPersistence';
