import type {
  ColorFxPattern,
  FixtureType,
  MidiTargetId,
  MidiTriggerMode,
  MoveFxPattern,
} from '../types/dmx.ts';

export type AppLanguage = 'en' | 'pt-PT';

export const LANGUAGE_LABELS: Record<AppLanguage, {native: string; subtitle: string}> = {
  en: {native: 'English', subtitle: 'English (International)'},
  'pt-PT': {native: 'Português (Portugal)', subtitle: 'Português Europeu'},
};

export interface TranslationCatalog {
  appTitle: string;
  // Welcome Screen
  welcomeSubtitle: string;
  welcomeEnterBtn: string;
  welcomeQuickBank: string;
  welcomeQuickFixtures: string;
  welcomeQuickAiPreset: string;
  welcomeFixturesMeta: (count: number) => string;
  welcomePresetsMeta: (count: number) => string;
  welcomeBanksMeta: (count: number) => string;
  welcomeHint: string;
  // TopBar
  navAriaLabel: string;
  navLive: string;
  navPad: string;
  navBank: string;
  navPads: string;
  navProgrammer: string;
  navFixtures: string;
  navEdit: string;
  navAudio: string;
  navNetwork: string;
  settingsButton: string;
  savePresetButton: string;

  // Settings Modal
  settingsTitle: string;
  settingsSubtitle: string;
  settingsLanguageLabel: string;
  settingsLanguageHint: string;
  settingsThemeLabel: string;
  settingsThemeHint: string;
  settingsThemeGroupClassic: string;
  settingsThemeGroupHardware: string;
  settingsThemeNames: Record<string, {name: string; desc: string}>;
  settingsInterfaceLabel: string;
  settingsTabletModeLabel: string;
  settingsTabletModeHint: string;
  settingsOn: string;
  settingsOff: string;
  settingsDone: string;
  settingsOfflineLabel: string;
  settingsOfflineHint: string;
  settingsOfflineReady: string;
  settingsOfflineSyncing: string;
  settingsOfflineConnOnline: string;
  settingsOfflineConnOffline: string;
  settingsBackupLabel: string;
  settingsBackupHint: string;
  settingsBackupFilenameLabel: string;
  settingsBackupFilenamePlaceholder: string;
  settingsDownloadBackup: string;
  settingsUploadBackup: string;
  settingsBackupDownloaded: (
    presetsCount: number,
    banksCount: number,
    fixturesCount: number,
    filename?: string,
  ) => string;
  settingsBackupRestored: string;
  settingsBackupInvalid: string;
  settingsResetLabel: string;
  settingsResetHint: string;
  settingsResetBtn: string;
  settingsResetConfirmPrompt: string;
  settingsResetConfirmBtn: string;
  settingsResetCancelBtn: string;
  settingsResetSuccess: string;
  settingsAdminLabel: string;
  settingsAdminHint: string;
  settingsAdminUsernameLabel: string;
  settingsAdminPasswordLabel: string;
  settingsAdminUnlockBtn: string;
  settingsAdminLockBtn: string;
  settingsAdminUnlockedBadge: (username: string) => string;
  settingsAdminInvalid: string;
  settingsAdminSessionExpired: string;
  settingsAdminServerOffline: string;
  settingsAdminDownloadWindows: string;
  settingsAdminDownloadWindowsExe: string;
  settingsAdminDownloadAndroid: string;
  settingsAdminDownloadAndroidOffline: string;
  settingsAdminDownloadSourceBackup: string;
  settingsAdminSourceBackupHint: string;
  settingsBackupSourceUnlockBtn: string;
  settingsBackupSourceHint: string;
  settingsAdminPackageHint: string;
  settingsAdminReleaseVersionLabel: string;
  settingsAdminNextVersionLabel: string;
  settingsAdminLastVersionLabel: string;
  settingsAdminBumpVersionBtn: string;
  settingsAdminFixturesIncluded: (count: number) => string;
  settingsAdminDownloaded: (pkgName: string) => string;
  settingsAdminDownloadError: string;
  settingsAdminChangeCredsBtn: string;
  settingsAdminChangeCredsTitle: string;
  settingsAdminCurrentPasswordLabel: string;
  settingsAdminNewUsernameLabel: string;
  settingsAdminNewPasswordLabel: string;
  settingsAdminConfirmPasswordLabel: string;
  settingsAdminSaveCredsBtn: string;
  settingsAdminCancelCredsBtn: string;
  settingsAdminCredsUpdated: (username: string) => string;
  settingsAdminPasswordMismatch: string;
  settingsAdminPasswordTooShort: string;
  settingsAdminUsernameInvalid: string;
  settingsAdminCurrentPasswordInvalid: string;
  settingsAdminCredsUpdateError: string;
  settingsAdminDefaultActiveHint: (username: string) => string;
  settingsAdminCustomActiveHint: (username: string) => string;
  settingsAdminEnvManagedHint: string;
  settingsAdminForgotOrChangeBtn: string;
  settingsAdminModeCurrentTab: string;
  settingsAdminModeLocalResetTab: string;
  settingsAdminModeRecoveryTab: string;
  settingsAdminCurrentUsernameLabel: string;
  settingsAdminRecoveryCodeLabel: string;
  settingsAdminLocalResetHint: string;
  settingsAdminRecoveryCodeHint: string;
  settingsAdminInvalidRecoveryCode: string;
  settingsAdminApplyNewPasswordBtn: string;
  settingsAdminManualTitle: string;
  settingsAdminManualHint: string;
  settingsAdminManualVenueLabel: string;
  settingsAdminManualOperatorLabel: string;
  settingsAdminManualNotesLabel: string;
  settingsAdminManualSaveBtn: string;
  settingsAdminManualDownloadPdfBtn: string;
  settingsAdminManualSaved: string;
  settingsAdminManualPdfReady: (filename: string) => string;

  // Live Console header strip
  readoutMaster: string;
  readoutBeams: string;
  readoutWash: string;
  readoutFx: string;
  readoutSmoke: string;
  layoutFxDeck: string;
  layoutSplit: string;
  layoutFaderWing: string;
  stageShowBtn: string;
  stageHideBtn: string;

  // Audio error
  audioMicError: string;

  // StageVisualizer
  stageAriaLabel: string;
  stageLiveTitle: string;
  stageFixturesCount: (count: number) => string;
  stageFrozen: string;
  stageBlackout: string;
  stageChannelPrefix: string;
  stageEditFixture: string;
  stageClose: string;
  stageMinimizeBtn: string;
  stageRestoreBtn: string;
  stageExpandBtn: string;
  stageCompactBtn: string;
  stageSizeLabel: string;
  stageDragResizeTitle: string;

  // Move FX
  moveFxAriaLabel: string;
  moveFxTitle: string;
  moveFxSubtitle: string;
  statusActive: string;
  statusOff: string;
  sliderSpeed: string;
  sliderSize: string;
  sliderFan: string;
  wheelParamsBtn: string;
  wheelShowFxBtn: string;
  movePatterns: Record<MoveFxPattern, string>;

  // Color FX
  colorFxAriaLabel: string;
  colorFxTitle: string;
  colorFxSubtitle: string;
  livePalette: string;
  slotPrimary: string;
  slotSecondary: string;
  slotAccent: string;
  selectColorSlotAria: (slotName: string) => string;
  swatchLabel: (slotName: string) => string;
  customColor: string;
  setColorAria: (hex: string) => string;
  sliderFadeSmooth: string;
  sliderPhaseShift: string;
  colorWheelTitle: string;
  staticColorsLabel: string;
  staticColorClearHint: string;
  colorPatterns: Record<ColorFxPattern, string>;

  // Flash FX Center
  flashCenterAriaLabel: string;
  tempoSync: string;
  increaseBpm: string;
  decreaseBpm: string;
  masterDimmerLabel: string;
  audioPulse: string;
  audioModeOff: string;
  audioModeSynth: string;
  audioModeMic: string;
  flashFxTitle: string;
  modeHold: string;
  modeLatch: string;
  flashSmoke: string;
  flashBlinder: string;
  flashStrobe: string;
  flashWow: string;
  latchDragTip: string;
  freezeActive: string;
  freezeIdle: string;
  blackoutActive: string;
  blackoutIdle: string;
  strobeRate: string;
  dimmerRailTitle: string;
  dimmerRailReset: string;
  panTiltCenter: string;
  centerAction: string;
  panTiltPadAria: string;
  beamFxTitle: string;
  zoomLabel: string;
  goboSpin: string;
  prism3x: string;
  irisPulse: string;
  uvLight: string;

  // Console Fader
  faderTooltip: string;

  // Fader Wing Panel
  stripTitle: string;
  stripSubtitle: string;
  stripEquipBtn: string;
  resetDimmers: string;
  fixturesAndColorsArrow: string;
  faderMaster: string;
  faderMasterSub: string;
  faderBeams: string;
  faderGroupSub: string;
  faderWash: string;
  faderParBarSub: string;
  faderBlinders: string;
  faderFxGrpSub: string;
  faderSmoke: string;
  faderHazeSub: string;
  faderMoveSpd: string;
  faderMoveSize: string;
  faderColorSpd: string;
  faderColorFade: string;
  faderEquipBtn: string;
  faderBeamZoom: string;
  faderOpticSub: string;
  faderStrobe: string;
  faderStrobeHzLabel: string;
  faderShiftColor: string;
  faderSpreadSub: string;
  faderFanMove: string;
  faderPhaseSub: string;
  faderSmoothSub: string;
  faderGlobalSub: string;
  faderMovingSub: string;
  faderHazeOutSub: string;
  faderFlashFxSub: string;
  equipDrawerTitle: string;
  equipDrawerSubtitle: string;
  autoColorFx: string;
  resetAllColors: (count: number) => string;
  closeBtn: string;
  setHexOnFixtureAria: (hex: string, name: string) => string;
  customColorForAria: (name: string) => string;
  dimmerFixtureLabel: (name: string) => string;
  wingTitle: string;
  wingSubtitle: string;
  wingTabGroups: string;
  wingTabFixtures: (count: number) => string;
  wingTabChannels: string;
  wingTabDmx512: string;
  wingTabUniverse: string;
  universeTitle: string;
  universeSubtitle: string;
  universeFormatBoth: string;
  universeFormatDec: string;
  universeFormatHex: string;
  universeFilterAll: string;
  universeFilterActive: string;
  universeFilterPatched: string;
  universeFilterOverridden: string;
  universeSearchPlaceholder: string;
  universePauseBtn: string;
  universeResumeBtn: string;
  universeStatsLine: (active: number, patched: number, overrides: number) => string;
  universeEmptyFiltered: string;
  universeResetFilters: string;
  universeUnpatchedLabel: string;
  universeOverriddenTag: string;
  universeInspectorChannel: (ch: number) => string;
  universeInspectorRelease: string;
  universeInspectorSetZero: string;
  universeInspectorSetFull: string;
  universeLabelPlaceholder: string;
  universeCustomLabelAria: (ch: number) => string;
  universeInspectorLabelAria: (ch: number) => string;
  universeClearLabelAria: (ch: number) => string;
  universeShiftClickHint: string;
  universeBulkSelectedSummary: (count: number, minCh: number, maxCh: number) => string;
  universeBulkLabelPlaceholder: string;
  universeBulkLabelAria: string;
  universeBulkApplyBtn: string;
  universeBulkClearLabelsBtn: (count: number) => string;
  universeBulkDeselectBtn: string;
  wingGroupsHeader: string;
  wingColorPerFixArrow: string;
  allGroups100: string;
  zeroGroups: string;
  blackoutGeneral: string;
  blackoutGeneralActive: string;
  groupFixturesBtn: (count: number) => string;
  groupFixturesStripTitle: string;
  groupFixturesFilterAll: string;
  groupFixturesEmptyInGroup: string;
  groupOpenChannelsTab: string;
  groupInlineChannelsTitle: (name: string, chCount: number) => string;
  fixtureColorFadeDimmerTitle: (name: string) => string;
  fixedColorBadge: (hex: string) => string;
  followingGlobalColorFx: string;
  returnToColorFx: string;
  clearColorsCount: (count: number) => string;
  allDimmers100: string;
  unmuteAll: string;
  quickPaletteFor: (name: string) => string;
  fixturePaletteTip: string;
  faderRed: string;
  faderGreen: string;
  faderBlue: string;
  btnFixedColor: string;
  btnColorEdit: string;
  btnMute: string;
  btnFlash: string;
  releaseFixture: (count: number) => string;
  btnRelease: string;
  btnAutoFx: string;
  noFixturesPatched: string;
  dmxUpperBanksAria: string;
  releaseAllCount: (count: number) => string;
  btnRelShort: string;
  btnLive: string;

  // Presets Dock & Save Modal
  presetsAriaLabel: string;
  presetsTitle: string;
  presetsCount: (count: number) => string;
  presetsHoldToSaveHint: string;
  presetsEmptySlot: string;
  presetsViewPages: string;
  presetsViewAll: string;
  presetsPrevPageAria: string;
  presetsNextPageAria: string;
  presetsRenameAria: (name: string) => string;
  presetsRenamePlaceholder: string;
  presetsSlotSavedFeedback: (slotNum: number, name: string) => string;
  saveCurrentPreset: string;
  deletePresetAria: (name: string) => string;
  washInactiveNotice: string;
  activateWashBtn: string;
  disablePresetFxBtn: string;
  disablePresetFxTitle: string;
  saveModalTitle: string;
  closeModalAria: string;
  presetNameLabel: string;
  presetNamePlaceholder: string;
  cancelBtn: string;
  savePresetBtn: string;

  // AI Preset Creator Mode
  aiPresetBtn: string;
  aiPresetBtnTitle: string;
  aiPresetModalTitle: string;
  aiPresetModalSubtitle: string;
  aiPresetPromptLabel: string;
  aiPresetPromptPlaceholder: string;
  aiPresetQuickStylesLabel: string;
  aiPresetEnergyLabel: string;
  aiPresetEnergyCalm: string;
  aiPresetEnergyMedium: string;
  aiPresetEnergyHigh: string;
  aiPresetGenerateBtn: string;
  aiPresetGeneratingBtn: string;
  aiPresetRegenerateBtn: string;
  aiPresetPreviewLiveBtn: string;
  aiPresetSaveApplyBtn: string;
  aiPresetNameLabel: string;
  aiPresetNoteLabel: string;
  aiPresetRigDetected: (count: number) => string;
  aiPresetMoveLabel: string;
  aiPresetColorLabel: string;
  aiPresetBeamLabel: string;
  aiPresetErrMissingPrompt: string;
  aiPresetErrOffline: string;
  aiPresetErrMissingKey: string;
  aiPresetErrRateLimit: string;
  aiPresetErrGeneric: string;
  aiPresetOfflineBadge: string;
  aiPresetCloudBadge: string;
  aiPresetPreferOfflineLabel: string;
  aiPresetBankTargetLabel: string;
  aiPresetSaveSceneBtn: string;
  aiPresetOfflineReadyHint: string;

  // Bank View & Undo/Redo
  bankManagerTitle: string;
  bankManagerSubtitle: string;
  undoBtn: string;
  redoBtn: string;
  undoTooltip: (label: string) => string;
  undoNothingTooltip: string;
  redoTooltip: (label: string) => string;
  redoNothingTooltip: string;
  historyTooltip: string;
  autoCycleLabel: string;
  autoCycleManual: string;
  autoCycleBeats: (beats: number) => string;
  newBankBtn: string;
  historyShortcutHint: string;
  closeHistoryBtn: string;
  historyEmpty: string;
  historyBeforePrefix: (label: string) => string;
  newBankPlaceholder: string;
  selectBankColorAria: (hex: string) => string;
  createBankBtn: string;
  deleteBankTitle: string;
  deleteBankBtn: string;
  newScenePlaceholder: (bankName: string) => string;
  sceneTagLabel: string;
  sceneTagColorAria: (hex: string) => string;
  createSceneBtn: string;
  bankEmptyTextBefore: string;
  bankEmptyTextStrong: string;
  editSceneSave: string;
  sceneCustomColors: (count: number) => string;
  sceneActive: string;
  sceneTrigger: string;
  sceneOverwriteTitle: string;
  sceneOverwriteBtn: string;
  sceneEditTitle: string;
  sceneDuplicateTitle: string;
  sceneDeleteTitle: string;
  bankDeckTitle: string;
  hideFadersBtn: string;
  showFadersBtn: string;
  minimizeFxDeckBtn: string;
  expandFxDeckBtn: string;
  undoFeedbackUndone: (label: string) => string;
  undoFeedbackRedone: (label: string) => string;
  undoFeedbackRestored: (label: string) => string;
  chkTriggerScene: (name: string) => string;
  chkCreateBank: (name: string) => string;
  chkDeleteBank: (name: string) => string;
  chkCreateScene: (name: string) => string;
  chkSaveScene: (name: string) => string;
  chkEditScene: (name: string) => string;
  chkDuplicateScene: (name: string) => string;
  sceneCopySuffix: string;
  chkDeleteScene: (name: string) => string;
  chkAdjustMoveFx: string;
  chkAdjustColorFx: string;
  chkAdjustFlashFx: string;
  chkAdjustBeamFx: string;
  chkTapBpm: string;
  chkAdjustBpm: string;
  chkAdjustMasterDimmer: string;
  chkAdjustGroupDimmers: string;
  chkAdjustFixtureDimmer: string;
  chkResetFixtureDimmers: string;
  chkToggleFixtureMute: string;
  chkUnmuteAllFixtures: string;
  chkChangeFixtureColor: string;
  chkClearFixtureColors: string;
  chkAdjustDmxChannel: (ch: number) => string;
  chkClearManualDmx: string;

  // Chase Sequencer
  chaseSectionTitle: string;
  chaseSectionSubtitle: string;
  chaseNewBtn: string;
  chaseEditBtn: string;
  chaseDuplicateBtn: string;
  chaseDeleteBtn: string;
  chasePlayBtn: string;
  chasePauseBtn: string;
  chaseResumeBtn: string;
  chaseStopBtn: string;
  chasePrevStepAria: string;
  chaseNextStepAria: string;
  chaseTapTempoBtn: string;
  chaseSpeedLabel: string;
  chaseUnitBpm: string;
  chaseUnitMs: string;
  chaseFadeTimeLabel: string;
  chaseSnapLabel: string;
  chaseDirectionLabel: string;
  chaseDirForward: string;
  chaseDirBackward: string;
  chaseDirPingPong: string;
  chaseDirRandom: string;
  chaseLoopLabel: string;
  chaseSinglePassLabel: string;
  chaseStopBehaviorLabel: string;
  chaseStopRestore: string;
  chaseStopBlackout: string;
  chaseStatusPlaying: string;
  chaseStatusPaused: string;
  chaseStatusStopped: string;
  chaseStepOf: (current: number, total: number) => string;
  chaseEmptySeq: string;
  chaseNoStepsNotice: string;
  chaseModalCreateTitle: string;
  chaseModalEditTitle: string;
  chaseNameLabel: string;
  chaseNamePlaceholder: string;
  chaseSourcesTitle: string;
  chaseCaptureDmxBtn: string;
  chaseCaptureDmxHint: string;
  chaseDmxSnapshotTag: string;
  chaseMissingSceneTag: string;
  chaseStepsListTitle: (count: number) => string;
  chaseDragReorderHint: string;
  chaseCustomDurationPlaceholder: string;
  chaseDurationLabel: string;
  chaseClearDurationTitle: string;
  chaseMoveUpAria: string;
  chaseMoveDownAria: string;
  chaseRemoveStepAria: string;
  chaseSaveBtn: string;
  chaseAddAllBankBtn: string;
  chaseSearchScenesPlaceholder: string;
  chaseActiveBannerStop: string;
  chaseActiveBannerOpen: string;
  chaseLiveSnapshotStepName: (n: number) => string;

  // Fixtures & DMX View
  dmxMatrixTitle: string;
  dmxMatrixSubtitle: string;
  dmxFreeChannel: string;
  dmxHoverHint: string;
  patchedFixturesTitle: string;
  totalLabel: string;
  searchFixturesPlaceholder: string;
  filterAll: string;
  filterBeams: string;
  filterWash: string;
  filterFx: string;
  resetRigBtn: string;
  noFixtureMatch: string;
  clearFiltersBtn: string;
  colFixture: string;
  colDmxAddr: string;
  colChannels: string;
  colInvert: string;
  colAction: string;
  hideChannelMap: string;
  showChannelMap: string;
  fixtureLibraryTitle: string;
  onlineSearchTab: string;
  uploadFileTab: string;
  dropProfileHint: string;
  selectProfileFileBtn: string;
  samplesLabel: string;
  discardProfileAria: string;
  dmxModeLabel: string;
  stageBehaviorLabel: string;
  qtyLabel: string;
  channelCountLabel: string;
  patchImportedBtn: (qty: number, addr: string) => string;
  quickAddTitle: string;
  quickAddSubtitle: string;
  fixtureProfileLabel: string;
  customNameLabel: string;
  customNamePlaceholder: string;
  nextFreeDmxLabel: string;
  patchToUniverseBtn: string;
  importUnsupportedErr: string;
  importReadErr: string;
  importInsufficientChErr: (needed: number, addr: number) => string;
  importPatchedNotice: (qty: number, name: string, ch: number, addr: string) => string;
  downloadFixtureBtn: string;
  downloadFixtureTitle: string;
  downloadFixtureAria: (name: string) => string;
  fixtureDownloadedNotice: (name: string, fileName: string) => string;
  modeSwitchOverlapErr: (name: string, start: number, end: number) => string;
  modeSwitchedNotice: (name: string, modeLabel: string, start: string, end: string) => string;
  fixtureTypeLabels: Record<FixtureType, string>;
  detectSectionTitle: string;
  detectStatusOk: string;
  detectStatusWarn: string;
  detectStatusErr: string;
  detectChannelsRecognized: (mapped: number, total: number) => string;
  detectStartAddrLabel: string;
  detectUseFreeAddrBtn: string;
  detectChannelMapTitle: string;
  detectTestFixtureBtn: string;
  detectTestingFixtureBtn: string;
  detectRoleLabels: Record<string, string>;
  fixturesSubTabPatch: string;
  fixturesSubTabForge: string;
  fixturesSubTabExternalApp: string;
  extAppTitle: string;
  extAppSubtitle: string;
  extAppUrlLabel: string;
  extAppUrlPlaceholder: string;
  extAppApplyUrlBtn: string;
  extAppResetDefaultBtn: string;
  extAppOpenNewTabBtn: string;
  extAppCopyUrlBtn: string;
  extAppCopiedBtn: string;
  extAppReloadFrameBtn: string;
  extAppInvalidUrlErr: string;
  extAppLovableHint: string;
  extAppPreviewTitle: string;

  // Color Pads View
  padsTitle: string;
  padsSubtitle: string;
  padsConnectedCount: (on: number, total: number) => string;
  padsMasterTitle: string;
  padsAllOnBtn: string;
  padsAllOffBtn: string;
  padsAutoFxBtn: string;
  padsFilterAll: string;
  padsFilterBeam: string;
  padsFilterWash: string;
  padsFilterFx: string;
  padsEmptyGroup: string;
  padsStateOn: string;
  padsStateOff: string;
  padsAutoFxLabel: string;
  padsFixedColorLabel: (hex: string) => string;
  padsClearColorBtn: string;
  padsCustomColorAria: (name: string) => string;
  padsTogglePowerAria: (name: string) => string;
  padsSelectColorAria: (colorName: string, targetName: string) => string;
  padsSmokeActiveLabel: string;
  padsSmokeIdleLabel: string;
  padsSmokeHoldBtn: string;
  padsMasterColorAria: (colorName: string) => string;
  padsModeToggle: string;
  padsModeFlash: string;
  padsIntensityLabel: string;
  padsIntensityAria: (name: string) => string;
  padsUvPaletteLabel: string;
  padsUvPureLabel: string;
  padsUvDeepLabel: string;
  padsUvElectricLabel: string;
  padsUvNeonLabel: string;
  padsUvBadge: string;
  padsMasterUvLabel: string;
  padsUvSelectAria: (uvLabel: string, targetName: string) => string;
  padsGroupSectionTitle: string;
  padsGroupWashLabel: string;
  padsGroupWash2Label: string;
  padsGroupBeamsLabel: string;
  padsGroupBarsLabel: string;
  padsGroupRotatingBarLabel: string;
  padsGroupSubtitle: (on: number, total: number) => string;
  padsGroupDimmerLabel: string;
  padsGroupDimmerAria: (groupName: string) => string;
  padsGroupPowerAria: (groupName: string) => string;
  padsGroupAssignBtn: string;
  padsGroupAssignDoneBtn: string;
  padsGroupAssignHint: string;
  padsGroupEmptyHint: string;
  padsEditColorsBtn: string;
  padsSaveColorsBtn: string;
  padsCancelEditColorsBtn: string;
  padsResetColorsBtn: string;
  padsAddColorBtn: string;
  padsColorsSavedNotice: string;
  padsEditColorsHint: string;
  padsColorNamePlaceholder: string;
  padsRemoveColorAria: (colorName: string) => string;

  // Online Fixture Search
  oflTitle: string;
  oflSearchPlaceholder: string;
  oflAllManufacturers: string;
  oflRetry: string;
  oflEmpty: string;
  oflLoad: string;
  oflSearchError: string;
  oflDownloadError: string;
  oflOnlineOnlyTitle: string;
  oflOnlineOnlyNotice: string;

  // RDM Autodiscovery
  rdmTitle: string;
  rdmSubtitle: string;
  rdmArtNetIp: string;
  rdmUni: string;
  rdmForceFlush: string;
  rdmScanning: string;
  rdmDiscoverBtn: string;
  rdmScanUsbBtn: string;
  rdmNodesLabel: string;
  rdmRespondersLabel: string;
  rdmReadyHint: string;
  rdmHideLog: string;
  rdmViewLog: (count: number) => string;
  rdmLogEmpty: string;
  rdmActive: string;
  rdmUnsupported: string;
  rdmEmptyResponded: string;
  rdmEmptyIdle: string;
  rdmEmptyHintBefore: string;
  rdmEmptyHintAfter: string;
  rdmAutoResolve: string;
  rdmImportNew: (count: number) => string;
  rdmImportAll: (count: number) => string;
  rdmColUid: string;
  rdmColFixtureMfg: string;
  rdmColCategory: string;
  rdmColFootprint: string;
  rdmColDmxAddr: string;
  rdmColActions: string;
  rdmConflictTitle: string;
  rdmIdentifying: string;
  rdmIdentify: string;
  rdmPatched: string;
  rdmPatch: string;
  rdmNoticeSetAddr: (addr: string, uid: string) => string;
  rdmNoticeAdded: (name: string, uid: string, addr: string) => string;
  rdmNoticePatchedMulti: (count: number) => string;
  rdmSerialUnsupportedErr: string;
  rdmSerialCancelErr: string;
  rdmServerRequiredNotice: string;

  // Live Edit View
  liveEditNoFixtures: string;
  selectFixtureTitle: string;
  manualControlCount: (count: number) => string;
  allFollowingFx: string;
  releaseAllBtn: string;
  liveEditTitleSuffix: string;
  liveEditSubtitle: string;
  manualControlActive: string;
  enableManualControl: string;
  manualPanTiltLabel: string;
  fixtureDimmerLabel: string;
  fixtureColorLabel: string;
  liveEditTip: string;

  // Audio Sync View
  audioEngineTitle: string;
  audioEngineSubtitle: string;
  clockOnly: string;
  testBeatSynth: string;
  liveMic: string;
  beatSensitivity: string;
  hwBackupTitle: string;
  hwBackupSubtitle: string;
  usbDmxOutput: string;
  connectDmxBtn: string;
  dmxDisconnected: string;
  dmxUnsupported: string;
  dmxConnected: string;
  dmxCancelled: string;
  usbDmxTitle: string;
  usbDmxSubtitle: string;
  usbDmxConnectBtn: string;
  usbDmxDisconnectBtn: string;
  usbDmxConnectingBtn: string;
  usbDmxTestBtn: string;
  usbDmxTestingBtn: string;
  usbDmxStatusDisconnected: string;
  usbDmxStatusConnecting: string;
  usbDmxStatusStreaming: (fps: number, frames: number) => string;
  usbDmxProtocolLabel: string;
  usbDmxProtoOpenBreak: string;
  usbDmxProtoOpenBaud: string;
  usbDmxProtoEnttecPro: string;
  usbDmxFootprintLabel: string;
  usbDmxFallbackBaudNotice: string;
  usbDmxDriversToggle: string;
  usbDmxDriverTitle: string;
  usbDmxDriverStep1: string;
  usbDmxDriverStep2: string;
  usbDmxDriverStep3: string;
  usbDmxDriverStep4: string;
  usbDmxFtdiLinkLabel: string;
  usbDmxErrUnsupported: string;
  usbDmxErrIframe: string;
  usbDmxErrPortBusy: string;
  usbDmxErrDriverHint: string;
  usbDmxErrCancelled: string;
  usbDmxErrDisconnected: string;
  usbDmxErrUnknown: (detail: string) => string;
  midiInputTitle: string;
  scanMidiBtn: string;
  midiUnsupported: string;
  midiDenied: string;
  midiNotScanned: string;
  midiReadySummary: (devices: number, bindings: number) => string;
  midiNoHwSummary: (bindings: number) => string;
  exportShowBtn: string;
  importShowBtn: string;

  // MIDI Mapping Panel & Targets
  midiTitle: string;
  midiSubtitle: string;
  midiFilterDeviceAria: string;
  midiAllInputs: (count: number) => string;
  midiDisconnectedTag: string;
  midiStandardMap: string;
  midiClearAll: string;
  midiStatusUnsupported: string;
  midiStatusDenied: string;
  midiStatusActive: (inputs: number, bindings: number) => string;
  midiStatusReady: (bindings: number) => string;
  midiStatusIdle: (bindings: number) => string;
  midiLastInput: string;
  midiMonitorHint: string;
  midiLearnActive: string;
  midiLearnPrompt: string;
  midiCancelEsc: string;
  midiTabAll: (count: number) => string;
  midiTabDimmers: string;
  midiTabTriggers: string;
  midiTabParams: string;
  midiTabAssigned: (count: number) => string;
  midiSearchPlaceholder: string;
  midiClearSearchAria: string;
  midiNoBindingsTitle: string;
  midiNoMatchTitle: string;
  midiNoBindingsHint: string;
  midiNoMatchHint: string;
  midiShowAllBtn: string;
  midiColTarget: string;
  midiColLiveState: string;
  midiColAssignment: string;
  midiColBehavior: string;
  midiColActions: string;
  midiMsgTypeLabel: string;
  midiMsgCc: string;
  midiMsgNote: string;
  midiMsgPitchBend: string;
  midiChannelLabel: string;
  midiAnyChannel: string;
  midiDoneBtn: string;
  midiUnassigned: string;
  midiInverted: string;
  midiNormal: string;
  midiListening: string;
  midiLearnBtn: string;
  midiEditTitle: string;
  midiEditBtn: string;
  midiLiveStateActive: string;
  midiLiveStateLive: string;
  midiLiveStateFrozen: string;
  midiModeLabels: Record<MidiTriggerMode, string>;
  midiTargets: Record<
    MidiTargetId,
    {label: string; categoryLabel: string; description: string}
  >;

  // Behringer X-Touch Integration
  xtouchTitle: string;
  xtouchSubtitle: string;
  xtouchBadgeDetected: (family: string) => string;
  xtouchBadgeReady: string;
  xtouchBadgeOff: string;
  xtouchTestBtn: string;
  xtouchTestSent: string;
  xtouchTestNoOut: string;
  xtouchModeMcu: string;
  xtouchModeMcuDesc: string;
  xtouchModeCompact: string;
  xtouchModeCompactDesc: string;
  xtouchModeMini: string;
  xtouchModeMiniDesc: string;
  xtouchModeOff: string;
  xtouchModeOffDesc: string;
  xtouchOutputLabel: string;
  xtouchOutputAuto: string;
  xtouchOutputNone: string;
  xtouchOptFeedback: string;
  xtouchOptTouchGuard: string;
  xtouchOptLcd: string;
  xtouchOptColors: string;
  xtouchOptBpm: string;
  xtouchMapTitle: string;
  xtouchGuideTitle: string;
  xtouchGuideBody: string;

  // Korg Pa4x MIDI Auto-Light
  korgTitle: string;
  korgSubtitle: string;
  korgStatusOff: string;
  korgStatusWaiting: string;
  korgStatusDetected: (family: string) => string;
  korgStatusPlaying: string;
  korgStatusDemo: string;
  korgStatusEndedWhite: string;
  korgEnableBtn: string;
  korgEnabledBtn: string;
  korgTestPlayBtn: string;
  korgTestWhiteBtn: string;
  korgInputLabel: string;
  korgInputAuto: string;
  korgInputAll: string;
  korgNotesLabel: string;
  korgSensitivityLabel: string;
  korgWhiteLevelLabel: string;
  korgOptWhiteOnEnd: string;
  korgOptAutoBpm: string;
  korgOptAutoColors: string;
  korgOptDrumFlashes: string;
  korgOptStopMoveOnEnd: string;
  korgIdleTimeoutLabel: string;
  korgGuideTitle: string;
  korgGuideBody: string;

  // Network Remote View
  wifiPairingTitle: string;
  wifiPairingSubtitle: string;
  syncConnected: string;
  syncConnecting: string;
  syncReconnecting: string;
  syncStandalone: string;
  standaloneNetworkNotice: string;
  refreshWifiAria: string;
  generatingQr: string;
  scanQrHint: string;
  tabletUrlLabel: string;
  detectingIp: string;
  copiedBtn: string;
  copyBtn: string;
  detectedLanIps: string;
  roomCodeLabel: string;
  joinBtn: string;
  deviceNameLabel: string;
  roleWindows: string;
  roleAndroid: string;
  roleWeb: string;
  tabletModeOn: string;
  tabletModeOff: string;
  connectedDevicesIn: (room: string) => string;
  onlineCount: (count: number) => string;
  waitingDevices: string;
  thisDeviceTag: string;
  artNetTitle: string;
  artNetSubtitle: string;
  artNetTransmitting: string;
  artNetDisabled: string;
  artNetIpLabel: string;
  artNetUniLabel: string;
  artNetPacketsSent: (count: number) => string;
  artNetApplyBtn: string;
  installTitle: string;
  installSubtitle: string;
  createWindowsExeBtn: string;
  creatingWindowsExeBtn: string;
  downloadAndroidOfflineBtn: string;
  downloadBatBtn: string;
  exeCreatedSuccess: (filename: string) => string;
  exeServerRequiredErr: string;
  exeBuildFailedErr: string;
  installAndroidNote: string;
  installStep1Before: string;
  installStep1After: string;
  installStep2: string;
  installStep3Before: string;
  installStep3Strong: string;
  installStep3After: string;
  netSettingsCardTitle: string;
  netSettingsCardSubtitle: string;
  netHostConnectTitle: string;
  netHostIpLabel: string;
  netHostIpPlaceholder: string;
  netConnectHostBtn: string;
  netClearHostBtn: string;
  netOpenHttpConsoleBtn: string;
  netMixedContentHint: string;
  netPushShowBtn: string;
  netPushedShowFeedback: string;
  netSelectLanIpHint: string;
  netRemoteFullControlActive: string;
  netHostUsbDmxBadge: string;
  netQrModeLan: string;
  netQrModeCloud: string;
  netQrModeManual: string;
  netQrBlockedDevTitle: string;
  netQrBlockedDevHint: string;
  netWindowsHostOfflineHint: string;
  netOpenTestLinkBtn: string;

  // PWA Install
  pwaInstalled: string;
  pwaInstallBtn: string;
  pwaIosBtn: string;
  pwaIosModalTitle: string;
  pwaIosStep1Before: string;
  pwaIosStep1Strong: string;
  pwaIosStep1After: string;
  pwaIosStep2Before: string;
  pwaIosStep2Strong: string;
  pwaManualHint: string;
  offlineBanner: string;

  // Channel Labels
  channelLabels: {
    movingHead: string[];
    ledPar: string[];
    blinder: string[];
    fogger: string[];
  };
}

export const TRANSLATIONS: Record<AppLanguage, TranslationCatalog> = {
  en: {
    appTitle: 'LightViana DMX — Live Lighting Console',
    welcomeSubtitle: 'Live stage lighting control and DMX console',
    welcomeEnterBtn: 'Enter Console',
    welcomeQuickBank: 'Banks & Scenes',
    welcomeQuickFixtures: 'Fixtures & DMX',
    welcomeQuickAiPreset: 'AI Preset',
    welcomeFixturesMeta: (count) => `${count} ${count === 1 ? 'fixture' : 'fixtures'}`,
    welcomePresetsMeta: (count) => `${count} ${count === 1 ? 'preset' : 'presets'}`,
    welcomeBanksMeta: (count) => `${count} ${count === 1 ? 'bank' : 'banks'}`,
    welcomeHint: 'Press Enter to open the live console',
    navAriaLabel: 'Console sections',
    navLive: 'Live Console',
    navPad: 'PAD',
    navBank: 'Bank',
    navPads: 'Color Pads',
    navProgrammer: 'Programmer',
    navFixtures: 'Fixtures & DMX',
    navEdit: 'Live Edit',
    navAudio: 'Audio & Sync',
    navNetwork: 'Wi-Fi & Devices',
    settingsButton: 'Settings',
    savePresetButton: 'Save Preset',

    settingsTitle: 'Settings',
    settingsSubtitle: 'Application preferences and console language',
    settingsLanguageLabel: 'Application Language',
    settingsLanguageHint: 'Switch the entire interface between English and European Portuguese.',
    settingsThemeLabel: 'Console Theme',
    settingsThemeHint: 'Choose a visual palette or realistic hardware surface for the console.',
    settingsThemeGroupClassic: 'Classic Booth Palettes',
    settingsThemeGroupHardware: 'Hardware Desks (Metal & Texture)',
    settingsThemeNames: {
      'stage-dark': {name: 'Obsidian Cyan', desc: 'Classic dark booth with cyan accents'},
      'amber-console': {name: 'Stage Amber', desc: 'Warm tungsten tones for dark venues'},
      'emerald-matrix': {name: 'Emerald Matrix', desc: 'Deep forest dark with green accents'},
      ultraviolet: {name: 'Ultraviolet', desc: 'Midnight indigo with violet highlights'},
      'crimson-booth': {name: 'Ruby Booth', desc: 'Low-glare red accents for night vision'},
      'titanium-studio': {name: 'Titanium Studio', desc: 'Brighter graphite steel for outdoor gigs'},
      'brushed-aluminum': {name: 'Brushed Aluminum', desc: 'Anodized slate faceplate with machined grain'},
      'gunmetal-rack': {name: 'Gunmetal Steel', desc: 'Heavy 19" rack steel with touring orange LEDs'},
      'carbon-desk': {name: 'Carbon Fiber Pro', desc: 'Woven carbon twill desk with cyan telemetry'},
      'analog-walnut': {name: 'Analog Walnut Desk', desc: 'Vintage studio console with warm bronze trim'},
      'brass-vintage': {name: 'Brushed Brass', desc: 'Oiled bronze & burnished gold hardware finish'},
      'matte-roadcase': {name: 'Roadcase Touring', desc: 'Powder-coated steel with high-vis lime cues'},
    },
    settingsInterfaceLabel: 'Interface & Touch',
    settingsTabletModeLabel: 'Tablet Touch Mode',
    settingsTabletModeHint: 'Prevents accidental text selection and optimizes touch controls on tablets.',
    settingsOn: 'Active',
    settingsOff: 'Off',
    settingsDone: 'Done',
    settingsOfflineLabel: 'Offline Mode & App Installation',
    settingsOfflineHint:
      'All fixtures, presets, scenes, 3D stage visualizer, DMX calculation, audio beat sync, and custom labels run 100% locally without internet.',
    settingsOfflineReady: 'Cached locally for offline launch',
    settingsOfflineSyncing: 'Caching app shell for offline use...',
    settingsOfflineConnOnline: 'Network Connected',
    settingsOfflineConnOffline: 'No Internet (Offline Engine Active)',
    settingsBackupLabel: 'Full Backup & Restore',
    settingsBackupHint:
      'Export or restore all presets, banks, scenes, patched fixtures, MIDI mappings, and preferences.',
    settingsBackupFilenameLabel: 'Backup File Name',
    settingsBackupFilenamePlaceholder: 'e.g. lightviana-show-2026',
    settingsDownloadBackup: 'Download Backup (.json)',
    settingsUploadBackup: 'Upload Backup (.json)',
    settingsBackupDownloaded: (p, b, f, filename) =>
      filename
        ? `Backup "${filename}" downloaded (${p} presets, ${b} banks, ${f} fixtures).`
        : `Backup downloaded (${p} presets, ${b} banks, ${f} fixtures).`,
    settingsBackupRestored: 'Backup restored successfully. All user changes are now active.',
    settingsBackupInvalid:
      'Invalid backup file. Please select a valid LightViana JSON backup.',
    settingsResetLabel: 'Factory Reset',
    settingsResetHint:
      'Restore the application to its original factory state (erases custom presets, scenes, fixtures, and MIDI mappings).',
    settingsResetBtn: 'Factory Reset',
    settingsResetConfirmPrompt:
      'Are you sure? All custom presets, banks, scenes, fixtures, and MIDI mappings will be permanently erased.',
    settingsResetConfirmBtn: 'Confirm Factory Reset',
    settingsResetCancelBtn: 'Cancel',
    settingsResetSuccess: 'Application restored to original factory defaults.',
    settingsAdminLabel: 'Administrator Mode — Full App Downloads',
    settingsAdminHint:
      'Sign in with administrator credentials to download complete offline/host builds for Windows and Android.',
    settingsAdminUsernameLabel: 'Administrator Username',
    settingsAdminPasswordLabel: 'Password',
    settingsAdminUnlockBtn: 'Unlock Administrator Mode',
    settingsAdminLockBtn: 'Lock',
    settingsAdminUnlockedBadge: (user) => `Unlocked (${user})`,
    settingsAdminInvalid: 'Invalid administrator username or password.',
    settingsAdminSessionExpired: 'Administrator session expired. Please sign in again.',
    settingsAdminServerOffline:
      'Administrator package downloads require the LightViana server (run via Start-LightViana-Windows.bat or web URL).',
    settingsAdminDownloadWindows: 'Download Windows App (.zip)',
    settingsAdminDownloadWindowsExe: 'Download Windows Installer (.exe)',
    settingsAdminDownloadAndroid: 'Download Android App (.zip)',
    settingsAdminDownloadAndroidOffline: 'Download Android App (Offline)',
    settingsAdminDownloadSourceBackup: 'Full App Backup (Source Code + Show .zip)',
    settingsAdminSourceBackupHint:
      'Saves 100% of the application source code, server, fixtures, presets, and current show snapshot into one portable ZIP archive so you can restore or resume development from this exact point anytime.',
    settingsBackupSourceUnlockBtn: 'Full App Source Backup (.zip) — Unlock Admin Below',
    settingsBackupSourceHint:
      'Want to save the entire application codebase (not just show settings) to resume from this exact checkpoint later?',
    settingsAdminPackageHint:
      'All 4 download formats share the exact same release version and include the fixtures/ folder. If Windows shows "This app can\'t run/install on your PC" (Smart App Control, S Mode, Store-only policy, or SmartScreen), download the Windows App (.zip), right-click -> "Extract All...", and run Install-LightViana-Windows.bat (0 .exe files).',
    settingsAdminReleaseVersionLabel: 'Active release version',
    settingsAdminNextVersionLabel: 'Next version',
    settingsAdminLastVersionLabel: 'Last downloaded',
    settingsAdminBumpVersionBtn: '+ New Version',
    settingsAdminFixturesIncluded: (count) =>
      `Includes fixtures/ folder (${count} fixture${count === 1 ? '' : 's'} backed up)`,
    settingsAdminDownloaded: (pkgName) => `Package "${pkgName}" downloaded successfully.`,
    settingsAdminDownloadError: 'Failed to generate application package.',
    settingsAdminChangeCredsBtn: 'Change Username & Password',
    settingsAdminChangeCredsTitle: 'Update Administrator Credentials',
    settingsAdminCurrentPasswordLabel: 'Current Password',
    settingsAdminNewUsernameLabel: 'New Username',
    settingsAdminNewPasswordLabel: 'New Password',
    settingsAdminConfirmPasswordLabel: 'Confirm New Password',
    settingsAdminSaveCredsBtn: 'Save Credentials',
    settingsAdminCancelCredsBtn: 'Cancel',
    settingsAdminCredsUpdated: (user) =>
      `Administrator credentials updated for "${user}".`,
    settingsAdminPasswordMismatch:
      'New password and confirmation do not match.',
    settingsAdminPasswordTooShort:
      'New password must be at least 6 characters.',
    settingsAdminUsernameInvalid:
      'Username must be between 2 and 32 characters.',
    settingsAdminCurrentPasswordInvalid: 'Current username or password is incorrect.',
    settingsAdminCredsUpdateError:
      'Failed to update administrator credentials.',
    settingsAdminDefaultActiveHint: (user) =>
      `Active user: ${user} (factory default credentials are active on this server — if you changed the password before a restart or fresh install, sign in with the default password or set a new one below).`,
    settingsAdminCustomActiveHint: (user) =>
      `Active administrator username: ${user} (case-insensitive).`,
    settingsAdminEnvManagedHint:
      'A server password (ADMIN_PASSWORD) is configured on this environment (previous in-app password changes do not persist across server restarts). Sign in with it or update your credentials below.',
    settingsAdminForgotOrChangeBtn: 'Change / Reset Password',
    settingsAdminModeCurrentTab: 'Current Password',
    settingsAdminModeLocalResetTab: 'Local Windows Reset',
    settingsAdminModeRecoveryTab: 'Recovery Code',
    settingsAdminCurrentUsernameLabel: 'Current Username',
    settingsAdminRecoveryCodeLabel: 'Recovery Code',
    settingsAdminLocalResetHint:
      'Running directly on the local Windows host: you can set a new administrator username and password below without the previous password.',
    settingsAdminRecoveryCodeHint:
      'Enter the ADMIN_RECOVERY_CODE configured in the server environment to set a new password.',
    settingsAdminInvalidRecoveryCode: 'Invalid recovery code.',
    settingsAdminApplyNewPasswordBtn: 'Save New Password & Unlock',
    settingsAdminManualTitle: 'Illustrated PDF User Manual (Updatable)',
    settingsAdminManualHint:
      'Automatically includes all current DMX fixtures, channel maps, presets, banks, USB-DMX/Offline/Tablet diagrams, and your editable show notes below.',
    settingsAdminManualVenueLabel: 'Show / Venue Name',
    settingsAdminManualOperatorLabel: 'Lighting Technician / Admin',
    settingsAdminManualNotesLabel: 'Technical Notes Included in Manual',
    settingsAdminManualSaveBtn: 'Save & Update Manual',
    settingsAdminManualDownloadPdfBtn: 'Download Illustrated PDF Manual',
    settingsAdminManualSaved: 'Manual details saved. Ready to generate updated PDF.',
    settingsAdminManualPdfReady: (filename) =>
      `Illustrated PDF User Manual "${filename}" downloaded successfully.`,

    readoutMaster: 'MASTER',
    readoutBeams: 'BEAMS',
    readoutWash: 'WASH',
    readoutFx: 'FX',
    readoutSmoke: 'SMOKE',
    layoutFxDeck: 'Quick Console',
    layoutSplit: 'FX + Faders',
    layoutFaderWing: 'Fader Wing',
    stageShowBtn: 'Show Stage',
    stageHideBtn: 'Hide Stage',

    audioMicError:
      'Microphone permission was denied or unavailable. Use Test Beat Synth or allow microphone access.',

    stageAriaLabel: 'Live 3D Stage Visualizer',
    stageLiveTitle: 'Live Stage',
    stageFixturesCount: (c) => `${c} Fixtures`,
    stageFrozen: 'Frozen',
    stageBlackout: 'Blackout',
    stageChannelPrefix: 'CH',
    stageEditFixture: 'Edit Fixture',
    stageClose: 'Close',
    stageMinimizeBtn: 'Minimize Stage',
    stageRestoreBtn: 'Restore Stage',
    stageExpandBtn: 'Expand Stage',
    stageCompactBtn: 'Compact Stage',
    stageSizeLabel: 'Size',
    stageDragResizeTitle: 'Drag to resize stage height',

    moveFxAriaLabel: 'Move FX Engine',
    moveFxTitle: 'Move FX',
    moveFxSubtitle: 'Pan & Tilt generators',
    statusActive: 'Active',
    statusOff: 'Off',
    sliderSpeed: 'Speed',
    sliderSize: 'Size',
    sliderFan: 'Fan',
    wheelParamsBtn: 'Adjust FX',
    wheelShowFxBtn: 'FX Wheel',
    movePatterns: {
      circle: 'Circle',
      figure8: 'Figure 8',
      pan_sweep: 'Pan Sweep',
      tilt_wave: 'Tilt Wave',
      cross: 'X Cross',
      ballyhoo: 'Ballyhoo',
      diamond: 'Diamond',
      snap_home: 'Snap Home',
    },

    colorFxAriaLabel: 'Color FX Engine',
    colorFxTitle: 'Color FX',
    colorFxSubtitle: 'RGBW palette & chases',
    livePalette: 'Live Palette',
    slotPrimary: 'Primary',
    slotSecondary: 'Secondary',
    slotAccent: 'Accent',
    selectColorSlotAria: (s) => `Select ${s} color`,
    swatchLabel: (s) => `${s} Swatch`,
    customColor: 'Custom',
    setColorAria: (h) => `Set color ${h}`,
    sliderFadeSmooth: 'Fade Smooth',
    sliderPhaseShift: 'Phase Shift',
    colorWheelTitle: 'RGB Color Wheel',
    staticColorsLabel: 'Static Color Override',
    staticColorClearHint: 'Tap active color again to resume FX',
    colorPatterns: {
      rainbow: 'Rainbow',
      dual_chase: 'Dual Chase',
      pulse_fade: 'Pulse Fade',
      ember: 'Warm Ember',
      ocean: 'Ocean Drift',
      sparkle: 'Sparkle',
      split: 'L / R Split',
      static_wash: 'Static Wash',
    },

    flashCenterAriaLabel: 'Flash FX and Master Control',
    tempoSync: 'Tempo Sync',
    increaseBpm: 'Increase BPM',
    decreaseBpm: 'Decrease BPM',
    masterDimmerLabel: 'Master Dimmer',
    audioPulse: 'Audio Pulse',
    audioModeOff: 'Off',
    audioModeSynth: 'Beat Synth',
    audioModeMic: 'Mic',
    flashFxTitle: 'Flash FX',
    modeHold: 'Hold',
    modeLatch: 'Latch',
    flashSmoke: 'Smoke',
    flashBlinder: 'Blinder',
    flashStrobe: 'Strobe',
    flashWow: 'WOW!',
    latchDragTip: 'Drag off to latch',
    freezeActive: 'Frozen',
    freezeIdle: 'Freeze',
    blackoutActive: 'Blackout Active',
    blackoutIdle: 'Blackout',
    strobeRate: 'Strobe Rate',
    dimmerRailTitle: 'Dimmers',
    dimmerRailReset: '100%',
    panTiltCenter: 'Pan / Tilt Center',
    centerAction: 'Center',
    panTiltPadAria: 'Pan and Tilt Center XY Pad',
    beamFxTitle: 'Beam FX',
    zoomLabel: 'Zoom',
    goboSpin: 'Gobo Spin',
    prism3x: '3x Prism',
    irisPulse: 'Iris Pulse',
    uvLight: 'UV Light',

    faderTooltip: 'Drag vertically · Double-click to reset',

    stripTitle: 'Dimmer, Color Fade & FX Faders',
    stripSubtitle: 'Master · Groups · Speed & Fade · Per-Fixture Colors',
    stripEquipBtn: 'Fixture Color & Dimmer',
    resetDimmers: 'Reset Dimmers',
    fixturesAndColorsArrow: 'Fixtures & Colors →',
    faderMaster: 'Master',
    faderMasterSub: 'ALL',
    faderBeams: 'Beams',
    faderGroupSub: 'GROUP',
    faderWash: 'Wash',
    faderParBarSub: 'PAR/BAR',
    faderBlinders: 'Blinders',
    faderFxGrpSub: 'FX GRP',
    faderSmoke: 'Smoke',
    faderHazeSub: 'HAZE',
    faderMoveSpd: 'Move Spd',
    faderMoveSize: 'Move Size',
    faderColorSpd: 'Color Spd',
    faderColorFade: 'Color Fade',
    faderEquipBtn: 'FIXT.',
    faderBeamZoom: 'Beam Zoom',
    faderOpticSub: 'OPTIC',
    faderStrobe: 'Strobe',
    faderStrobeHzLabel: 'Strobe Hz',
    faderShiftColor: 'Color Shift',
    faderSpreadSub: 'SPREAD',
    faderFanMove: 'Move Fan',
    faderPhaseSub: 'PHASE',
    faderSmoothSub: 'SMOOTH',
    faderGlobalSub: 'GLOBAL',
    faderMovingSub: 'MOVING',
    faderHazeOutSub: 'HAZE OUT',
    faderFlashFxSub: 'FLASH FX',
    equipDrawerTitle: 'Color & Dimmer per Fixture',
    equipDrawerSubtitle: 'Select any fixture to change its color live',
    autoColorFx: 'Auto Color FX',
    resetAllColors: (c) => `Reset All Colors (${c})`,
    closeBtn: 'Close',
    setHexOnFixtureAria: (h, n) => `Set color ${h} on ${n}`,
    customColorForAria: (n) => `Custom color for ${n}`,
    dimmerFixtureLabel: (n) => `${n} Dimmer`,
    wingTitle: 'Fader Wing — Dimmers, Colors & DMX Channels',
    wingSubtitle: 'Touch faders synced live with Windows Art-Net & Android Tablet',
    wingTabGroups: 'Groups & FX',
    wingTabFixtures: (c) => `Fixtures & Color (${c})`,
    wingTabChannels: 'Fixture Channels',
    wingTabDmx512: 'DMX 512 Banks',
    wingTabUniverse: 'Universe Monitor',
    universeTitle: 'Universe 1 Live Monitor',
    universeSubtitle: 'Real-time hexadecimal and decimal output across all 512 DMX channels',
    universeFormatBoth: 'DEC + HEX',
    universeFormatDec: 'DEC',
    universeFormatHex: 'HEX',
    universeFilterAll: 'All (512)',
    universeFilterActive: 'Active (> 0)',
    universeFilterPatched: 'Patched',
    universeFilterOverridden: 'Overridden',
    universeSearchPlaceholder: 'Filter channel (1-512) or fixture...',
    universePauseBtn: 'Freeze Readout',
    universeResumeBtn: 'Live Readout',
    universeStatsLine: (active, patched, overrides) =>
      `512 ch · ${active} active · ${patched} patched · ${overrides} overrides`,
    universeEmptyFiltered: 'No DMX channels match the current filter.',
    universeResetFilters: 'Show All 512 Channels',
    universeUnpatchedLabel: 'Unpatched',
    universeOverriddenTag: 'OVR',
    universeInspectorChannel: (ch) => `DMX ${String(ch).padStart(3, '0')}`,
    universeInspectorRelease: 'Release to FX',
    universeInspectorSetZero: '000 (0x00)',
    universeInspectorSetFull: '255 (0xFF)',
    universeLabelPlaceholder: 'Add label...',
    universeCustomLabelAria: (ch) => `Custom label for DMX channel ${ch}`,
    universeInspectorLabelAria: (ch) => `Edit label for DMX channel ${ch}`,
    universeClearLabelAria: (ch) => `Clear custom label for DMX channel ${ch}`,
    universeShiftClickHint: 'Shift+Click to multi-select',
    universeBulkSelectedSummary: (count, minCh, maxCh) =>
      `${count} channels selected · CH ${String(minCh).padStart(3, '0')}–${String(maxCh).padStart(3, '0')}`,
    universeBulkLabelPlaceholder: 'Label for selected channels...',
    universeBulkLabelAria: 'Bulk label for selected DMX channels',
    universeBulkApplyBtn: 'Apply Label',
    universeBulkClearLabelsBtn: (count) =>
      count > 0 ? `Clear Labels (${count})` : 'Clear Labels',
    universeBulkDeselectBtn: 'Clear Selection',
    wingGroupsHeader: 'Master & Group Dimmers + Live FX Engine Parameters',
    wingColorPerFixArrow: 'Color & Dimmer per Fixture →',
    allGroups100: 'All Groups 100%',
    zeroGroups: 'Zero Groups',
    blackoutGeneral: 'General Blackout',
    blackoutGeneralActive: 'BLACKOUT ON',
    groupFixturesBtn: (count) => (count === 1 ? '1 Fix.' : `Fixtures (${count})`),
    groupFixturesStripTitle: 'Fixture Individual Faders',
    groupFixturesFilterAll: 'All',
    groupFixturesEmptyInGroup: 'No fixtures installed in this group yet.',
    groupOpenChannelsTab: 'Full Channels Tab →',
    groupInlineChannelsTitle: (name, chCount) => `${name} — All ${chCount} Channel Faders`,
    fixtureColorFadeDimmerTitle: (n) => `${n} — Color, Fade & Dimmer`,
    fixedColorBadge: (h) => `Fixed Color ${h}`,
    followingGlobalColorFx: 'Following global Color FX',
    returnToColorFx: 'Return to Color FX',
    clearColorsCount: (c) => `Clear Colors (${c})`,
    allDimmers100: 'All Dimmers 100%',
    unmuteAll: 'Unmute All',
    quickPaletteFor: (n) => `Quick Palette for ${n}`,
    fixturePaletteTip:
      'Tip: Click any fixture in the fader rack below to swap its color or adjust RGB / Dimmer faders individually.',
    faderRed: 'Red',
    faderGreen: 'Green',
    faderBlue: 'Blue',
    btnFixedColor: 'FIXED COLOR',
    btnColorEdit: 'COLOR / EDIT',
    btnMute: 'MUTE',
    btnFlash: 'FLASH',
    releaseFixture: (c) => `Release Fixture (${c})`,
    btnRelease: 'RELEASE',
    btnAutoFx: 'FX AUTO',
    noFixturesPatched: 'No fixtures patched.',
    dmxUpperBanksAria: 'Upper DMX 512 banks (257 to 512)',
    releaseAllCount: (c) => `Release All (${c})`,
    btnRelShort: 'REL.',
    btnLive: 'LIVE',

    presetsAriaLabel: 'Show Presets',
    presetsTitle: 'Presets (50 Slots)',
    presetsCount: (c) => `${c}/50 Saved`,
    presetsHoldToSaveHint: 'Tap to recall · Hold any slot to save',
    presetsEmptySlot: 'Hold to Save',
    presetsViewPages: 'Slots 1–50',
    presetsViewAll: 'Saved Only',
    presetsPrevPageAria: 'Previous 10 presets',
    presetsNextPageAria: 'Next 10 presets',
    presetsRenameAria: (n) => `Rename preset ${n}`,
    presetsRenamePlaceholder: 'New name...',
    presetsSlotSavedFeedback: (slotNum, name) =>
      `Saved "${name}" to Slot #${String(slotNum).padStart(2, '0')}`,
    saveCurrentPreset: 'Save Current',
    deletePresetAria: (n) => `Delete preset ${n}`,
    washInactiveNotice: 'Wash is at 0% / Muted',
    activateWashBtn: 'Enable Wash',
    disablePresetFxBtn: 'Turn Off FX',
    disablePresetFxTitle: 'Turn off active Move, Color, Beam and Flash effects from presets',
    saveModalTitle: 'Save Show Preset',
    closeModalAria: 'Close modal',
    presetNameLabel: 'Preset Name',
    presetNamePlaceholder: 'e.g. Main Stage Drop',
    cancelBtn: 'Cancel',
    savePresetBtn: 'Save Preset',

    aiPresetBtn: 'AI Preset',
    aiPresetBtnTitle: 'Open AI Preset Creator mode to generate custom stage scenes automatically',
    aiPresetModalTitle: 'AI Preset Mode',
    aiPresetModalSubtitle:
      'Describe the mood, song, or venue moment to build a complete DMX Preset or Scene for your fixtures (works Online & Offline)',
    aiPresetPromptLabel: 'What atmosphere or lighting look do you want?',
    aiPresetPromptPlaceholder: 'e.g. Energetic techno drop in electric cyan and magenta with fast moving beams and prism...',
    aiPresetQuickStylesLabel: 'Quick Ideas',
    aiPresetEnergyLabel: 'Energy Level',
    aiPresetEnergyCalm: 'Calm / Ambient',
    aiPresetEnergyMedium: 'Club / Groove',
    aiPresetEnergyHigh: 'High Impact / Drop',
    aiPresetGenerateBtn: 'Generate Preset / Scene',
    aiPresetGeneratingBtn: 'Creating preset...',
    aiPresetRegenerateBtn: 'Generate Variation',
    aiPresetPreviewLiveBtn: 'Test on Stage',
    aiPresetSaveApplyBtn: 'Save & Apply Preset',
    aiPresetNameLabel: 'Preset / Scene Name',
    aiPresetNoteLabel: 'Lighting Design Note',
    aiPresetRigDetected: (count) => `Tailored to ${count} patched fixture${count === 1 ? '' : 's'}`,
    aiPresetMoveLabel: 'Move FX',
    aiPresetColorLabel: 'Color FX',
    aiPresetBeamLabel: 'Optics / Beam',
    aiPresetErrMissingPrompt: 'Describe the lighting mood or choose a quick idea first.',
    aiPresetErrOffline: 'Cloud AI unavailable — generated locally in Offline Engine mode for your fixtures.',
    aiPresetErrMissingKey: 'Cloud AI key not set — generated locally in Offline Engine mode for your fixtures.',
    aiPresetErrRateLimit: 'AI service busy — generated locally in Offline Engine mode for your fixtures.',
    aiPresetErrGeneric: 'Cloud AI unavailable — generated locally in Offline Engine mode.',
    aiPresetOfflineBadge: 'Offline Engine Active',
    aiPresetCloudBadge: 'Cloud AI Active',
    aiPresetPreferOfflineLabel: 'Force Offline Mode (no internet)',
    aiPresetBankTargetLabel: 'Target Bank (Scene)',
    aiPresetSaveSceneBtn: 'Save as Scene',
    aiPresetOfflineReadyHint: 'Works 100% offline with your installed fixtures — save as a Preset or directly into any Bank Scene.',

    bankManagerTitle: 'Bank — Scene Manager',
    bankManagerSubtitle:
      'Create, organize, and trigger full Scenes (FX + Dimmers + Per-Fixture Colors)',
    undoBtn: 'Undo',
    redoBtn: 'Redo',
    undoTooltip: (l) => `Undo: ${l} (Ctrl+Z)`,
    undoNothingTooltip: 'Nothing to undo (Ctrl+Z)',
    redoTooltip: (l) => `Redo: ${l} (Ctrl+Y)`,
    redoNothingTooltip: 'Nothing to redo (Ctrl+Y)',
    historyTooltip: 'View console and Scene edit history',
    autoCycleLabel: 'Auto-Cycle:',
    autoCycleManual: 'Manual',
    autoCycleBeats: (b) => `${b} Beats`,
    newBankBtn: 'New Bank',
    historyShortcutHint: 'State history for quick recovery',
    closeHistoryBtn: 'Close history',
    historyEmpty:
      'No changes recorded in this session yet. Create, save, delete, or adjust a Scene to capture previous states.',
    historyBeforePrefix: (l) => `Before: ${l}`,
    newBankPlaceholder: 'Bank Name (e.g. Bank 3 · Sunset)',
    selectBankColorAria: (h) => `Select bank color ${h}`,
    createBankBtn: 'Create Bank',
    deleteBankTitle: 'Delete selected Bank',
    deleteBankBtn: 'Delete Bank',
    newScenePlaceholder: (b) => `New Scene in ${b}...`,
    sceneTagLabel: 'Tag:',
    sceneTagColorAria: (h) => `Scene tag color ${h}`,
    createSceneBtn: 'Create Scene (Capture Current Look)',
    bankEmptyTextBefore: 'This Bank has no Scenes yet. Dial in a look below and click',
    bankEmptyTextStrong: 'Create Scene (Capture Current Look)',
    editSceneSave: 'Save',
    sceneCustomColors: (c) => `${c} colors`,
    sceneActive: 'Active',
    sceneTrigger: 'Trigger',
    sceneOverwriteTitle: 'Update Scene with current look',
    sceneOverwriteBtn: 'Save',
    sceneEditTitle: 'Edit Scene name and tag',
    sceneDuplicateTitle: 'Duplicate Scene',
    sceneDeleteTitle: 'Delete Scene',
    bankDeckTitle: 'Scene Creation Console (Move FX · Flash · Color FX · Faders)',
    hideFadersBtn: 'Hide Faders',
    showFadersBtn: 'Show Faders',
    minimizeFxDeckBtn: 'Minimize FX Deck',
    expandFxDeckBtn: 'Expand FX Deck',
    undoFeedbackUndone: (l) => `Undone: ${l}`,
    undoFeedbackRedone: (l) => `Redone: ${l}`,
    undoFeedbackRestored: (l) => `Restored state before: ${l}`,
    chkTriggerScene: (n) => `Trigger Scene «${n}»`,
    chkCreateBank: (n) => `Create Bank «${n}»`,
    chkDeleteBank: (n) => `Delete Bank «${n}»`,
    chkCreateScene: (n) => `Create Scene «${n}»`,
    chkSaveScene: (n) => `Save Scene «${n}»`,
    chkEditScene: (n) => `Edit Scene «${n}»`,
    chkDuplicateScene: (n) => `Duplicate Scene «${n}»`,
    sceneCopySuffix: '(Copy)',
    chkDeleteScene: (n) => `Delete Scene «${n}»`,
    chkAdjustMoveFx: 'Adjust Move FX',
    chkAdjustColorFx: 'Adjust Color FX',
    chkAdjustFlashFx: 'Adjust Flash FX',
    chkAdjustBeamFx: 'Adjust Beam FX',
    chkTapBpm: 'Tap BPM',
    chkAdjustBpm: 'Adjust BPM',
    chkAdjustMasterDimmer: 'Adjust Master Dimmer',
    chkAdjustGroupDimmers: 'Adjust Group Dimmers',
    chkAdjustFixtureDimmer: 'Adjust Fixture Dimmer',
    chkResetFixtureDimmers: 'Reset Fixture Dimmers',
    chkToggleFixtureMute: 'Toggle Fixture Mute',
    chkUnmuteAllFixtures: 'Unmute All Fixtures',
    chkChangeFixtureColor: 'Change Fixture Color',
    chkClearFixtureColors: 'Clear Fixture Colors',
    chkAdjustDmxChannel: (ch) => `Adjust DMX Channel ${ch}`,
    chkClearManualDmx: 'Clear Manual DMX Channels',

    chaseSectionTitle: 'Chase Sequencer',
    chaseSectionSubtitle: 'Drift-free DMX scene sequencer with linear channel fade',
    chaseNewBtn: 'New Chase',
    chaseEditBtn: 'Edit Chase',
    chaseDuplicateBtn: 'Duplicate',
    chaseDeleteBtn: 'Delete',
    chasePlayBtn: 'Play',
    chasePauseBtn: 'Pause',
    chaseResumeBtn: 'Resume',
    chaseStopBtn: 'Stop',
    chasePrevStepAria: 'Previous step',
    chaseNextStepAria: 'Next step',
    chaseTapTempoBtn: 'Tap Tempo',
    chaseSpeedLabel: 'Speed',
    chaseUnitBpm: 'BPM',
    chaseUnitMs: 'ms',
    chaseFadeTimeLabel: 'Fade Time',
    chaseSnapLabel: 'Snap',
    chaseDirectionLabel: 'Direction',
    chaseDirForward: 'Forward',
    chaseDirBackward: 'Backward',
    chaseDirPingPong: 'Ping-Pong',
    chaseDirRandom: 'Random',
    chaseLoopLabel: 'Loop',
    chaseSinglePassLabel: '1x Pass',
    chaseStopBehaviorLabel: 'On Stop',
    chaseStopRestore: 'Restore Prior',
    chaseStopBlackout: 'Blackout',
    chaseStatusPlaying: 'PLAYING',
    chaseStatusPaused: 'PAUSED',
    chaseStatusStopped: 'STOPPED',
    chaseStepOf: (current, total) => `Step ${current}/${total}`,
    chaseEmptySeq: 'No Chases created yet. Build a sequence from your existing Scenes or live DMX captures.',
    chaseNoStepsNotice: 'Add at least one step to play this Chase.',
    chaseModalCreateTitle: 'Create DMX Chase',
    chaseModalEditTitle: 'Edit DMX Chase',
    chaseNameLabel: 'Chase Name',
    chaseNamePlaceholder: 'e.g. Main Stage Pulse',
    chaseSourcesTitle: 'Available Scenes & Live DMX',
    chaseCaptureDmxBtn: 'Capture Live DMX',
    chaseCaptureDmxHint: 'Saves current 512 DMX channels as a sequence step',
    chaseDmxSnapshotTag: 'DMX Snapshot',
    chaseMissingSceneTag: 'Missing Scene',
    chaseStepsListTitle: (count) => `Chase Steps (${count})`,
    chaseDragReorderHint: 'Drag steps or use up/down buttons to reorder',
    chaseCustomDurationPlaceholder: 'Auto',
    chaseDurationLabel: 'Duration (ms)',
    chaseClearDurationTitle: 'Reset to global Chase speed',
    chaseMoveUpAria: 'Move step up',
    chaseMoveDownAria: 'Move step down',
    chaseRemoveStepAria: 'Remove step',
    chaseSaveBtn: 'Save Chase',
    chaseAddAllBankBtn: '+ Add Bank',
    chaseSearchScenesPlaceholder: 'Filter scenes...',
    chaseActiveBannerStop: 'Stop Chase',
    chaseActiveBannerOpen: 'Open Sequencer',
    chaseLiveSnapshotStepName: (n) => `DMX Capture #${n}`,

    dmxMatrixTitle: 'Live DMX Output — Universe 1',
    dmxMatrixSubtitle: 'Real-time channel value matrix 001–512',
    dmxFreeChannel: 'Free',
    dmxHoverHint: 'Hover over any channel to inspect DMX value',
    patchedFixturesTitle: 'Patched Fixtures',
    totalLabel: 'Total',
    searchFixturesPlaceholder: 'Search fixtures...',
    filterAll: 'All',
    filterBeams: 'Beams',
    filterWash: 'Wash',
    filterFx: 'FX',
    resetRigBtn: 'Reset Rig',
    noFixtureMatch: 'No fixtures match your filter.',
    clearFiltersBtn: 'Clear filters',
    colFixture: 'Fixture',
    colDmxAddr: 'DMX Addr',
    colChannels: 'Channels',
    colInvert: 'Invert',
    colAction: 'Action',
    hideChannelMap: 'Hide channel map',
    showChannelMap: 'Show channel map',
    fixtureLibraryTitle: 'Fixture Library',
    onlineSearchTab: 'Online Search',
    uploadFileTab: 'Upload File',
    dropProfileHint: 'Drop an OFL .json, DMX .csv, or .ssl2 file here',
    selectProfileFileBtn: 'Select .json / .csv / .ssl2',
    samplesLabel: 'Samples:',
    discardProfileAria: 'Discard imported profile',
    dmxModeLabel: 'DMX Mode',
    stageBehaviorLabel: 'Stage Behavior',
    qtyLabel: 'Qty',
    channelCountLabel: 'Channel Count',
    patchImportedBtn: (qty, addr) =>
      `Patch ${qty > 1 ? `${qty}x ` : ''}at CH ${addr}`,
    quickAddTitle: 'Quick Add Fixture',
    quickAddSubtitle: 'Automatically patches to next free DMX channel',
    fixtureProfileLabel: 'Fixture Profile',
    customNameLabel: 'Custom Name',
    customNamePlaceholder: 'e.g. Beam Truss #5',
    nextFreeDmxLabel: 'Next Free DMX Address',
    patchToUniverseBtn: 'Patch to Universe',
    importUnsupportedErr:
      'Unsupported format. Please upload an OFL .json, DMX .csv, or .ssl2 file.',
    importReadErr: 'Failed to parse fixture profile.',
    importInsufficientChErr: (needed, addr) =>
      `Insufficient DMX channels in Universe 1 (need ${needed}ch starting at CH ${addr}).`,
    importPatchedNotice: (qty, name, ch, addr) =>
      `Patched ${qty}x ${name} (${ch}ch) starting at CH ${addr}.`,
    downloadFixtureBtn: 'Download',
    downloadFixtureTitle: 'Download fixture profile (.json)',
    downloadFixtureAria: (name) => `Download fixture ${name}`,
    fixtureDownloadedNotice: (name, fileName) =>
      `Downloaded fixture "${name}" as ${fileName}.`,
    modeSwitchOverlapErr: (name, start, end) =>
      `Cannot switch to 10CH Mode D: CH ${String(start).padStart(3, '0')}–${String(end).padStart(3, '0')} overlaps "${name}". Adjust DMX address first.`,
    modeSwitchedNotice: (name, modeLabel, start, end) =>
      `Switched "${name}" to ${modeLabel} (CH ${start}–${end}).`,
    fixtureTypeLabels: {
      moving_head: 'Moving Head Beam',
      led_par: 'RGBW LED Par',
      pixel_bar: 'LED Pixel Bar',
      blinder: 'Audience Blinder',
      fogger: 'Fog / Haze Machine',
    },
    detectSectionTitle: 'Equipment Detection & Verification',
    detectStatusOk: 'Verified OK',
    detectStatusWarn: 'Check Details',
    detectStatusErr: 'Issue Found',
    detectChannelsRecognized: (mapped, total) => `${mapped}/${total} channels recognized`,
    detectStartAddrLabel: 'Start DMX Address',
    detectUseFreeAddrBtn: 'Use Next Free',
    detectChannelMapTitle: 'Detected Channel Map',
    detectTestFixtureBtn: 'Test Fixture (2.5s)',
    detectTestingFixtureBtn: 'Testing DMX...',
    detectRoleLabels: {
      dimmer: 'Dimmer',
      red: 'Red',
      green: 'Green',
      blue: 'Blue',
      white: 'White',
      amber: 'Amber',
      uv: 'UV',
      strobe: 'Strobe',
      macro: 'Macro',
      speed: 'Speed',
      pan: 'Pan',
      tilt: 'Tilt',
      unknown: 'Aux / Unmapped',
    },
    fixturesSubTabPatch: 'Fixtures & DMX Patch',
    fixturesSubTabForge: 'FixtureForge DMX',
    fixturesSubTabExternalApp: 'Lovable Web App',
    extAppTitle: 'FixtureForge DMX — Published Web App',
    extAppSubtitle: 'Direct access and embedded preview for https://beam-manual-to-fixture.lovable.app',
    extAppUrlLabel: 'Application URL',
    extAppUrlPlaceholder: 'https://...',
    extAppApplyUrlBtn: 'Load URL',
    extAppResetDefaultBtn: 'Default Link',
    extAppOpenNewTabBtn: 'Open in New Tab',
    extAppCopyUrlBtn: 'Copy Link',
    extAppCopiedBtn: 'Copied',
    extAppReloadFrameBtn: 'Reload Frame',
    extAppInvalidUrlErr: 'Please enter a valid http:// or https:// URL.',
    extAppLovableHint:
      'Running the live published app at beam-manual-to-fixture.lovable.app. Use the FixtureForge DMX tab right next to this one for the built-in studio integrated directly with your LightViana DMX universe.',
    extAppPreviewTitle: 'Live Web Application',

    padsTitle: 'Connected Fixtures — Color Pads',
    padsSubtitle: 'One-tap color palette and instant On/Off pads for every patched fixture',
    padsConnectedCount: (on, total) => `${on}/${total} active`,
    padsMasterTitle: 'Master Palette (All Visible)',
    padsAllOnBtn: 'All On',
    padsAllOffBtn: 'All Off',
    padsAutoFxBtn: 'Auto Color FX',
    padsFilterAll: 'All',
    padsFilterBeam: 'Beams',
    padsFilterWash: 'Wash',
    padsFilterFx: 'FX',
    padsEmptyGroup: 'No connected fixtures in this group.',
    padsStateOn: 'ON',
    padsStateOff: 'OFF',
    padsAutoFxLabel: 'Following Color FX',
    padsFixedColorLabel: (hex) => `Color ${hex}`,
    padsClearColorBtn: 'Auto FX',
    padsCustomColorAria: (name) => `Pick custom color for ${name}`,
    padsTogglePowerAria: (name) => `Toggle light on or off for ${name}`,
    padsSelectColorAria: (colorName, targetName) => `Toggle ${colorName} on ${targetName}`,
    padsSmokeActiveLabel: 'Smoke / Output Active',
    padsSmokeIdleLabel: 'Standby (Off)',
    padsSmokeHoldBtn: 'Hold Burst',
    padsMasterColorAria: (colorName) => `Turn ${colorName} on or off across visible fixtures`,
    padsModeToggle: 'Tap (On/Off)',
    padsModeFlash: 'Flash (Release Off)',
    padsIntensityLabel: 'Intensity',
    padsIntensityAria: (name) => `Intensity fader for ${name}`,
    padsUvPaletteLabel: 'UV Palette',
    padsUvPureLabel: 'Pure UV',
    padsUvDeepLabel: 'Deep UV',
    padsUvElectricLabel: 'UV Violet',
    padsUvNeonLabel: 'UV Neon',
    padsUvBadge: 'UV ACTIVE',
    padsMasterUvLabel: 'Master Pure UV',
    padsUvSelectAria: (uvLabel, targetName) => `Toggle ${uvLabel} on ${targetName}`,
    padsGroupSectionTitle: 'Equipment Groups',
    padsGroupWashLabel: 'Wash',
    padsGroupWash2Label: 'Wash 2',
    padsGroupBeamsLabel: 'Beams',
    padsGroupBarsLabel: 'Bars',
    padsGroupRotatingBarLabel: 'Rotating Bar',
    padsGroupSubtitle: (on, total) =>
      total === 0 ? '0 fixtures' : `${on}/${total} active`,
    padsGroupDimmerLabel: 'Dimmer',
    padsGroupDimmerAria: (groupName) => `Dimmer fader for ${groupName}`,
    padsGroupPowerAria: (groupName) => `Turn ${groupName} on or off`,
    padsGroupAssignBtn: 'Fixtures',
    padsGroupAssignDoneBtn: 'Done',
    padsGroupAssignHint: 'Select which fixtures belong to this group:',
    padsGroupEmptyHint: 'No fixtures assigned yet — click Fixtures to assign.',
    padsEditColorsBtn: 'Edit Colors',
    padsSaveColorsBtn: 'Save Colors',
    padsCancelEditColorsBtn: 'Cancel',
    padsResetColorsBtn: 'Reset Default',
    padsAddColorBtn: 'Add Color',
    padsColorsSavedNotice: 'Colors saved!',
    padsEditColorsHint:
      'Pick any color and edit its name, then click Save Colors to apply and keep your palette.',
    padsColorNamePlaceholder: 'Color name',
    padsRemoveColorAria: (colorName) => `Remove color ${colorName}`,

    oflTitle: 'Online Library (Open Fixture Library)',
    oflSearchPlaceholder: 'Search brand or model (e.g. Chauvet, ADJ, Spot)...',
    oflAllManufacturers: 'All Manufacturers',
    oflRetry: 'Retry',
    oflEmpty: 'No fixtures found for this search.',
    oflLoad: 'Load',
    oflSearchError: 'Failed to search online fixture library.',
    oflDownloadError: 'Could not download fixture profile.',
    oflOnlineOnlyTitle: 'Internet Connection Required',
    oflOnlineOnlyNotice:
      'Fixture Library search only works in online mode with an active internet connection. Local file upload (.json / .csv / .ssl2) and Quick Add Fixture continue to work offline.',

    rdmTitle: 'RDM Autodiscovery (ANSI E1.20 · Art-RDM)',
    rdmSubtitle:
      'Automatic discovery of RDM fixtures on the Art-Net network (UDP 6454) or via USB-DMX/RDM interface',
    rdmArtNetIp: 'Art-Net IP',
    rdmUni: 'Uni',
    rdmForceFlush: 'Force TOD Flush',
    rdmScanning: 'Scanning RDM...',
    rdmDiscoverBtn: 'Discover RDM Fixtures',
    rdmScanUsbBtn: 'Scan USB-RDM',
    rdmNodesLabel: 'Art-Net Nodes:',
    rdmRespondersLabel: 'RDM Responders:',
    rdmReadyHint:
      'RDM engine ready · Sends OpPoll + OpTodRequest + GET:DEVICE_INFO to detect UIDs automatically',
    rdmHideLog: 'Hide RDM Log',
    rdmViewLog: (c) => `View RDM Log (${c})`,
    rdmLogEmpty: 'No RDM packets sent in this session yet.',
    rdmActive: 'RDM Active',
    rdmUnsupported: 'No RDM',
    rdmEmptyResponded: 'No RDM fixtures responded to this scan.',
    rdmEmptyIdle: 'No RDM fixtures scanned in this session.',
    rdmEmptyHintBefore:
      'Connect your Art-Net/RDM node to the same Wi-Fi/Ethernet network (or pick a USB-DMX adapter with RDM support) and click',
    rdmEmptyHintAfter: 'to discover UIDs, models, and DMX channels automatically.',
    rdmAutoResolve: 'Auto-resolve DMX channel conflicts on import',
    rdmImportNew: (c) => `Import ${c} New to Patch`,
    rdmImportAll: (c) => `Import All (${c})`,
    rdmColUid: 'RDM UID',
    rdmColFixtureMfg: 'Fixture / Manufacturer',
    rdmColCategory: 'Category',
    rdmColFootprint: 'Footprint',
    rdmColDmxAddr: 'DMX Addr',
    rdmColActions: 'Actions',
    rdmConflictTitle: 'Overlaps an already patched fixture',
    rdmIdentifying: 'Identifying',
    rdmIdentify: 'Identify',
    rdmPatched: 'Patched',
    rdmPatch: 'Patch',
    rdmNoticeSetAddr: (addr, uid) => `Sent SET:DMX_START_ADDRESS (${addr}) to UID ${uid}.`,
    rdmNoticeAdded: (name, uid, addr) => `Added "${name}" (UID ${uid}) at CH ${addr}.`,
    rdmNoticePatchedMulti: (c) => `${c} RDM fixture${c > 1 ? 's' : ''} patched to Universe 1.`,
    rdmSerialUnsupportedErr:
      'Web Serial DMX/RDM requires Chrome or Edge in a secure context (HTTPS or localhost).',
    rdmSerialCancelErr: 'USB-DMX/RDM port selection cancelled or unavailable.',
    rdmServerRequiredNotice:
      'Art-Net UDP network RDM discovery requires the LightViana Host server. You can still use Scan USB-RDM directly.',

    liveEditNoFixtures:
      'No fixtures patched yet. Add a fixture in Fixtures & DMX first.',
    selectFixtureTitle: 'Select Fixture',
    manualControlCount: (c) =>
      `${c} fixture${c > 1 ? 's' : ''} in manual control`,
    allFollowingFx: 'All fixtures following FX engine',
    releaseAllBtn: 'Release All',
    liveEditTitleSuffix: 'Live Edit',
    liveEditSubtitle: 'Overrides Move FX and Color FX for this fixture in real time',
    manualControlActive: 'Manual Control Active',
    enableManualControl: 'Enable Manual Control',
    manualPanTiltLabel: 'Manual Pan / Tilt Position',
    fixtureDimmerLabel: 'Fixture Dimmer',
    fixtureColorLabel: 'Fixture Color',
    liveEditTip:
      'Tip: Click directly on any fixture in the Live Stage visualizer above to select it here immediately.',

    audioEngineTitle: 'Audio Beat Engine',
    audioEngineSubtitle:
      'Synchronize dimmers and color pulses to live audio or internal beat synth',
    clockOnly: 'Clock Only',
    testBeatSynth: 'Test Beat Synth',
    liveMic: 'Live Microphone',
    beatSensitivity: 'Beat Trigger Sensitivity',
    hwBackupTitle: 'Hardware & Show Backup',
    hwBackupSubtitle:
      'Connect USB-DMX adapters, MIDI consoles, or export show & MIDI files',
    usbDmxOutput: 'USB-DMX Serial Output',
    connectDmxBtn: 'Connect DMX',
    dmxDisconnected: 'Disconnected',
    dmxUnsupported: 'Web Serial DMX requires Chrome or Edge over HTTPS.',
    dmxConnected: 'Connected (250 kbps DMX-512)',
    dmxCancelled: 'Port selection cancelled or unavailable.',
    usbDmxTitle: 'USB-DMX Hardware Output (DOREMiDi / FTDI)',
    usbDmxSubtitle:
      'Live 250 kbps DMX-512 streaming with BREAK + MAB framing over Web Serial',
    usbDmxConnectBtn: 'Connect USB-DMX',
    usbDmxDisconnectBtn: 'Disconnect',
    usbDmxConnectingBtn: 'Connecting...',
    usbDmxTestBtn: 'Test Signal (White)',
    usbDmxTestingBtn: 'Stop Test',
    usbDmxStatusDisconnected: 'Not connected — plug cable and select COM port',
    usbDmxStatusConnecting: 'Opening 250 kbps 8N2 serial port...',
    usbDmxStatusStreaming: (fps, frames) =>
      `Streaming DMX-512 · ${fps} fps · ${frames} frames`,
    usbDmxProtocolLabel: 'Cable Protocol / Break Method',
    usbDmxProtoOpenBreak: 'DOREMiDi / FTDI Open DMX (Signal BREAK)',
    usbDmxProtoOpenBaud: 'Open DMX Fallback (Baud-Drop 57600)',
    usbDmxProtoEnttecPro: 'Enttec DMX USB Pro (Buffered)',
    usbDmxFootprintLabel: 'DMX Frame Size',
    usbDmxFallbackBaudNotice:
      'Driver did not accept native Signal BREAK — switched automatically to Baud-Drop 57600 break mode.',
    usbDmxDriversToggle: 'Drivers & Troubleshooting (DOREMiDi / SHEHDS)',
    usbDmxDriverTitle: 'Setup & Driver Guide (Windows / macOS / SHEHDS Par)',
    usbDmxDriverStep1:
      '1. Windows Drivers: DOREMiDi USB-to-DMX cables use an FTDI chipset. If no COM port shows up, install the official FTDI VCP Drivers and replug the cable so "USB Serial Port (COMx)" appears in Device Manager.',
    usbDmxDriverStep2:
      '2. Free the COM Port: Close QLC+, FreeStyler, DMXControl, or other browser tabs using the cable before clicking Connect.',
    usbDmxDriverStep3:
      '3. Browser Context: Use Desktop Chrome or Edge at http://localhost:3000 (via Start-LightViana-Windows.bat) or a standalone HTTPS tab. Embedded iframes or mobile browsers do not expose USB Serial.',
    usbDmxDriverStep4:
      '4. SHEHDS 18x18W Par: Set the light menu to d001 (10CH) or A001 (6CH) matching the patched fixture in Fixtures & DMX, then click Test Signal.',
    usbDmxFtdiLinkLabel: 'Download Official FTDI VCP Drivers',
    usbDmxErrUnsupported:
      'Web Serial is not available in this browser. Open LightViana in Desktop Chrome or Edge (Windows/macOS/Linux).',
    usbDmxErrIframe:
      'This embedded preview iframe blocks direct USB Serial access. Open LightViana in a standalone Chrome/Edge window or run Start-LightViana-Windows.bat (http://localhost:3000).',
    usbDmxErrPortBusy:
      'Could not open the USB-DMX port (port busy or driver locked). Close QLC+/FreeStyler/other tabs, replug the cable, and verify FTDI VCP drivers.',
    usbDmxErrDriverHint:
      'Serial driver rejected DMX 250 kbps 8N2 configuration. Install FTDI VCP drivers or try Open DMX Fallback (Baud-Drop 57600).',
    usbDmxErrCancelled: 'USB-DMX port selection was cancelled.',
    usbDmxErrDisconnected: 'USB-DMX cable was unplugged or connection was lost.',
    usbDmxErrUnknown: (detail) => `USB-DMX error: ${detail}`,
    midiInputTitle: 'MIDI Controller Input',
    scanMidiBtn: 'Scan MIDI',
    midiUnsupported: 'Web MIDI API is not supported in this browser.',
    midiDenied: 'MIDI permission denied by browser.',
    midiNotScanned: 'Not scanned',
    midiReadySummary: (d, b) =>
      `${d} controller${d > 1 ? 's' : ''} ready · ${b} binding${b === 1 ? '' : 's'}`,
    midiNoHwSummary: (b) =>
      `No MIDI hardware detected via USB · ${b} binding${b === 1 ? '' : 's'}`,
    exportShowBtn: 'Export Show',
    importShowBtn: 'Import Show',

    midiTitle: 'MIDI Controller Mapping',
    midiSubtitle:
      'Bind external USB MIDI faders, encoders, and trigger pads to master dimmers, group submasters, and FX across all views',
    midiFilterDeviceAria: 'Filter MIDI input device',
    midiAllInputs: (c) => `All MIDI Inputs (${c})`,
    midiDisconnectedTag: '(Disconnected)',
    midiStandardMap: 'Standard CC Map',
    midiClearAll: 'Clear All',
    midiStatusUnsupported: 'Web MIDI API requires Chrome, Edge, or desktop Chromium',
    midiStatusDenied: 'MIDI access permission denied by browser',
    midiStatusActive: (i, b) =>
      `${i} MIDI input${i > 1 ? 's' : ''} active · ${b} mapping${b === 1 ? '' : 's'} saved`,
    midiStatusReady: (b) =>
      `Web MIDI Ready · No USB controller detected · ${b} mapping${b === 1 ? '' : 's'} saved`,
    midiStatusIdle: (b) =>
      `Click Scan MIDI to initialize USB controllers · ${b} mapping${b === 1 ? '' : 's'} saved`,
    midiLastInput: 'Last input:',
    midiMonitorHint: 'Move a MIDI fader or press a controller pad to monitor input',
    midiLearnActive: 'MIDI Learn Active:',
    midiLearnPrompt: 'Move a fader, turn an encoder, or press a pad on your controller to bind',
    midiCancelEsc: 'Cancel (Esc)',
    midiTabAll: (c) => `All Targets (${c})`,
    midiTabDimmers: 'Master & Groups (5)',
    midiTabTriggers: 'FX Triggers (12)',
    midiTabParams: 'FX Parameters (7)',
    midiTabAssigned: (c) => `Assigned (${c})`,
    midiSearchPlaceholder: 'Filter targets...',
    midiClearSearchAria: 'Clear search',
    midiNoBindingsTitle: 'No MIDI bindings configured yet',
    midiNoMatchTitle: 'No console targets match your current filter',
    midiNoBindingsHint:
      'Switch to All Targets and click Learn MIDI on any dimmer or FX control, or load the Standard CC Map.',
    midiNoMatchHint: 'Reset the search text or category filter to view all bindable controls.',
    midiShowAllBtn: 'Show All Targets',
    midiColTarget: 'Console Target',
    midiColLiveState: 'Live State',
    midiColAssignment: 'MIDI Assignment',
    midiColBehavior: 'Behavior',
    midiColActions: 'Actions',
    midiMsgTypeLabel: 'Msg Type',
    midiMsgCc: 'CC (Control Change)',
    midiMsgNote: 'Note On/Off',
    midiMsgPitchBend: 'Pitch Bend (14-bit)',
    midiChannelLabel: 'Channel',
    midiAnyChannel: 'Any (1–16)',
    midiDoneBtn: 'Done',
    midiUnassigned: 'Unassigned',
    midiInverted: 'Inverted',
    midiNormal: 'Normal',
    midiListening: 'Listening...',
    midiLearnBtn: 'Learn MIDI',
    midiEditTitle: 'Edit CC/Note manually',
    midiEditBtn: 'Edit',
    midiLiveStateActive: 'ACTIVE',
    midiLiveStateLive: 'LIVE',
    midiLiveStateFrozen: 'FROZEN',
    midiModeLabels: {
      fader: 'Fader (0–100%)',
      momentary: 'Momentary Hold',
      toggle: 'Toggle On/Off',
      trigger: 'One-Shot Trigger',
    },
    xtouchTitle: 'Behringer X-Touch Console Bridge',
    xtouchSubtitle:
      'Bidirectional USB MIDI control with motorized faders, touch-guard, LED rings, colored LCD scribble strips, and live BPM display',
    xtouchBadgeDetected: (family) => `${family} Connected`,
    xtouchBadgeReady: 'Protocol Ready',
    xtouchBadgeOff: 'Disabled',
    xtouchTestBtn: 'Test Hardware',
    xtouchTestSent: 'Ping Sent to X-Touch',
    xtouchTestNoOut: 'No MIDI Output Port',
    xtouchModeMcu: 'X-Touch (MCU Motorized)',
    xtouchModeMcuDesc:
      'Native Mackie Control: 9 motorized faders, 8 V-Pot encoders, REC/SOLO/MUTE, transport & LCD scribble strips',
    xtouchModeCompact: 'X-Touch Compact (CC)',
    xtouchModeCompactDesc:
      'Standard MIDI Mode on Ch 1: bidirectional CC faders 1–9, encoders & performance buttons',
    xtouchModeMini: 'X-Touch Mini (Ch 11)',
    xtouchModeMiniDesc:
      'Standard Mode Layer A on Ch 11: 8 rotary encoders, main fader & 16 LED buttons',
    xtouchModeOff: 'Off (Generic MIDI)',
    xtouchModeOffDesc:
      'Disable native X-Touch protocol and use only custom MIDI Learn mappings below',
    xtouchOutputLabel: 'MIDI Output Port (Motorized Feedback)',
    xtouchOutputAuto: 'Auto-Match X-Touch',
    xtouchOutputNone: 'Disabled (Input Only)',
    xtouchOptFeedback: 'Motor Feedback',
    xtouchOptTouchGuard: 'Touch Guard',
    xtouchOptLcd: 'LCD Scribble Strips',
    xtouchOptColors: 'LCD Colors',
    xtouchOptBpm: 'BPM Timecode',
    xtouchMapTitle: 'Live 8-Channel + Master Surface Map (MCU)',
    xtouchGuideTitle: 'Quick Setup:',
    xtouchGuideBody:
      'On the Behringer X-Touch, hold Channel 1 Select while powering on, turn encoder 1 to choose MC (Mackie Control) and encoder 2 to USB, then press Ch 1 Select again to save. Use Chrome or Edge for Web MIDI + SysEx LCD support.',
    korgTitle: 'Korg Pa4X MIDI Auto-Light',
    korgSubtitle:
      'Drives all lights automatically from MIDIfiles (drums, bass & melody) and switches every fixture to white when the song ends',
    korgStatusOff: 'Disabled',
    korgStatusWaiting: 'Waiting for MIDIfile',
    korgStatusDetected: (family) => `${family} Ready`,
    korgStatusPlaying: 'Playing · MIDI Sync',
    korgStatusDemo: 'Demo Active',
    korgStatusEndedWhite: 'MIDI Ended · White Lights',
    korgEnableBtn: 'Enable Auto-Light',
    korgEnabledBtn: 'Auto-Light Active',
    korgTestPlayBtn: 'Test MIDI Beat',
    korgTestWhiteBtn: 'Test End (White)',
    korgInputLabel: 'Korg MIDI Input Port',
    korgInputAuto: 'Auto-Detect Korg Pa4X',
    korgInputAll: 'All MIDI Inputs (except X-Touch)',
    korgNotesLabel: 'NOTES',
    korgSensitivityLabel: 'Reactivity Sensitivity',
    korgWhiteLevelLabel: 'End-of-Song White Level',
    korgOptWhiteOnEnd: 'White on MIDI End',
    korgOptAutoBpm: 'MIDI Clock BPM',
    korgOptAutoColors: 'Auto Color Changes',
    korgOptDrumFlashes: 'Snare / Crash Flashes',
    korgOptStopMoveOnEnd: 'Stop Move on White',
    korgIdleTimeoutLabel: 'End Timeout',
    korgGuideTitle: 'Korg Pa4X Setup:',
    korgGuideBody:
      'Connect Korg Pa4X USB MIDI to your PC. On the keyboard go to Global → MIDI → MIDI Out and route Song/Player tracks (especially Ch 10 Drums) to USB, and turn on Clock Send for exact BPM sync. When a MIDIfile stops (or goes idle), all fixtures automatically turn crisp white.',
    midiTargets: {
      master_dimmer: {
        label: 'Master Dimmer',
        categoryLabel: 'Master',
        description: 'Global console output dimmer (0–100%)',
      },
      group_beam: {
        label: 'Group: Beams',
        categoryLabel: 'Group Dimmer',
        description: 'Moving head & beam group submaster',
      },
      group_wash: {
        label: 'Group: Wash / Pars',
        categoryLabel: 'Group Dimmer',
        description: 'LED pars & wash fixtures submaster',
      },
      group_fx: {
        label: 'Group: FX / Bars',
        categoryLabel: 'Group Dimmer',
        description: 'Pixel bars & effect fixtures submaster',
      },
      group_smoke: {
        label: 'Group: Smoke / Haze',
        categoryLabel: 'Group Dimmer',
        description: 'Continuous haze / fog output level',
      },
      fx_strobe: {
        label: 'Flash: Strobe',
        categoryLabel: 'FX Trigger',
        description: 'High-speed white strobe burst',
      },
      fx_blinder: {
        label: 'Flash: Blinder',
        categoryLabel: 'FX Trigger',
        description: 'Full crowd blinder override',
      },
      fx_smoke: {
        label: 'Flash: Smoke Jet',
        categoryLabel: 'FX Trigger',
        description: 'Momentary fogger burst trigger',
      },
      fx_blackout: {
        label: 'Toggle: Blackout',
        categoryLabel: 'FX Trigger',
        description: 'Mute all DMX dimmer output',
      },
      fx_freeze: {
        label: 'Toggle: Freeze',
        categoryLabel: 'FX Trigger',
        description: 'Hold current DMX frame',
      },
      fx_tap_bpm: {
        label: 'Trigger: Tap BPM',
        categoryLabel: 'FX Trigger',
        description: 'Tap tempo beat detection',
      },
      fx_move_toggle: {
        label: 'Engine: Move FX On/Off',
        categoryLabel: 'FX Trigger',
        description: 'Enable or pause movement generator',
      },
      fx_color_toggle: {
        label: 'Engine: Color FX On/Off',
        categoryLabel: 'FX Trigger',
        description: 'Enable or pause color chase generator',
      },
      fx_gobo_spin: {
        label: 'Beam FX: Gobo Spin',
        categoryLabel: 'FX Trigger',
        description: 'Toggle moving head gobo rotation',
      },
      fx_prism: {
        label: 'Beam FX: 3-Facet Prism',
        categoryLabel: 'FX Trigger',
        description: 'Split beam into prism array',
      },
      fx_iris_pulse: {
        label: 'Beam FX: Iris Pulse',
        categoryLabel: 'FX Trigger',
        description: 'Beat-synced iris aperture pulse',
      },
      fx_uv_mode: {
        label: 'Beam FX: UV Wash',
        categoryLabel: 'FX Trigger',
        description: 'Deep ultraviolet wash override',
      },
      fx_move_speed: {
        label: 'Move FX: Speed',
        categoryLabel: 'FX Parameter',
        description: 'Pan/tilt movement speed (0–100%)',
      },
      fx_move_size: {
        label: 'Move FX: Size / Amplitude',
        categoryLabel: 'FX Parameter',
        description: 'Movement sweep range (0–100%)',
      },
      fx_color_speed: {
        label: 'Color FX: Speed',
        categoryLabel: 'FX Parameter',
        description: 'Color chase rate (0–100%)',
      },
      fx_color_fade: {
        label: 'Color FX: Fade Glide',
        categoryLabel: 'FX Parameter',
        description: 'RGB crossfade smoothness (0–100%)',
      },
      fx_color_shift: {
        label: 'Color FX: Phase Shift',
        categoryLabel: 'FX Parameter',
        description: 'Fixture-to-fixture color offset (0–100%)',
      },
      fx_beam_zoom: {
        label: 'Beam FX: Zoom / Spread',
        categoryLabel: 'FX Parameter',
        description: 'Beam aperture angle (0–100%)',
      },
      fx_strobe_rate: {
        label: 'Flash FX: Strobe Rate',
        categoryLabel: 'FX Parameter',
        description: 'Strobe flash frequency (2–24 Hz)',
      },
    },

    wifiPairingTitle: 'Wi-Fi Pairing Windows ↔ Android Tablet',
    wifiPairingSubtitle: 'Real-time WebSocket sync across your local Wi-Fi router',
    syncConnected: 'Live Synced',
    syncConnecting: 'Connecting...',
    syncReconnecting: 'Reconnecting...',
    syncStandalone: 'Standalone Offline Mode',
    standaloneNetworkNotice:
      'Running directly from a local folder (file://). Lighting engine, stage visualizer, presets, and backups run locally. Launch Start-LightViana-Windows.bat for Wi-Fi tablet sync and Art-Net UDP.',
    refreshWifiAria: 'Refresh Wi-Fi addresses',
    generatingQr: 'Generating QR...',
    scanQrHint: 'Scan with your Android Tablet camera',
    tabletUrlLabel: 'Wi-Fi URL for Android Tablet',
    detectingIp: 'Detecting local IP...',
    copiedBtn: 'Copied',
    copyBtn: 'Copy',
    detectedLanIps: 'Detected LAN IPs:',
    roomCodeLabel: 'Room Code',
    joinBtn: 'Join',
    deviceNameLabel: 'Device Name',
    roleWindows: 'Windows PC',
    roleAndroid: 'Android Tablet',
    roleWeb: 'Web',
    tabletModeOn: 'Tablet Touch Mode: Active',
    tabletModeOff: 'Tablet Touch Mode: Off',
    connectedDevicesIn: (r) => `Connected Devices in ${r}`,
    onlineCount: (c) => `${c} online`,
    waitingDevices: 'Waiting for devices...',
    thisDeviceTag: '(This device)',
    artNetTitle: 'Art-Net DMX Output (Windows)',
    artNetSubtitle: 'Sends real 512-channel ArtDmx UDP packets on port 6454',
    artNetTransmitting: 'Transmitting',
    artNetDisabled: 'Disabled',
    artNetIpLabel: 'Destination / Broadcast IP',
    artNetUniLabel: 'Universe',
    artNetPacketsSent: (c) => `Packets sent: ${c}`,
    artNetApplyBtn: 'Apply Art-Net',
    installTitle: 'Windows & Android 1-Click Installation',
    installSubtitle: 'Build a Windows .exe installer or install directly on Android in 1 tap',
    createWindowsExeBtn: 'Create Windows Installer (.exe)',
    creatingWindowsExeBtn: 'Building .exe...',
    downloadAndroidOfflineBtn: 'Download Android App (Offline)',
    downloadBatBtn: 'Download Windows .BAT',
    exeCreatedSuccess: (filename) =>
      `"${filename}" created — double-click on Windows for 1-click install with Desktop icon.`,
    exeServerRequiredErr:
      'Building the Windows .exe installer requires the active LightViana server (not available in file:// mode).',
    exeBuildFailedErr: 'Failed to generate the Windows .exe installer.',
    installAndroidNote:
      'Note: Android cannot run Windows .exe files directly. On Android, scan the QR code in Chrome and tap "Install App" (1 tap), or save the offline Android console.',
    installStep1Before: '1. On Windows PC: run the generated',
    installStep1After: '(1-click install, no admin password needed) or Start-LightViana-Windows.bat for Host Server.',
    installStep2: '2. Connect Windows PC and Android Tablet to the same Wi-Fi network.',
    installStep3Before: '3. Scan the QR code above in Android Chrome and tap',
    installStep3Strong: 'Install App / Add to Home Screen',
    installStep3After: 'for 1-tap standalone DMX control.',
    netSettingsCardTitle: 'Application Settings',
    netSettingsCardSubtitle: 'Choose the display language for the entire console',
    netHostConnectTitle: 'Connect Tablet to Windows Host via Wi-Fi IP',
    netHostIpLabel: 'Windows Host IP or URL',
    netHostIpPlaceholder: 'e.g. 192.168.1.50 or 192.168.1.50:3000',
    netConnectHostBtn: 'Connect',
    netClearHostBtn: 'Disconnect',
    netOpenHttpConsoleBtn: 'Open Local Wi-Fi Console',
    netMixedContentHint:
      'This page is open over HTTPS, so your browser blocks local http:// connections. Tap below to open the Windows PC local Wi-Fi URL directly on your tablet.',
    netPushShowBtn: 'Push Show to Network',
    netPushedShowFeedback: 'Show synced!',
    netSelectLanIpHint: 'Tap a Wi-Fi IP below if the PC has multiple network adapters:',
    netRemoteFullControlActive:
      'Full Wi-Fi Remote Control Active — every fader, Color Pad, Bank/Scene, Fixture, Live Edit, Audio Beat Pulse, and DMX Test controls the Windows Host live.',
    netHostUsbDmxBadge: 'USB-DMX Live',
    netQrModeLan: 'Local Wi-Fi Host (Instant)',
    netQrModeCloud: 'Shared Public App',
    netQrModeManual: 'Manual Windows Host IP',
    netQrBlockedDevTitle: 'Preview URL blocked on phones',
    netQrBlockedDevHint:
      'The private ais-dev URL requires your Google session and hangs on external Android devices. Run LightViana on Windows (Start-LightViana-Windows.bat or desktop shortcut) or enter your Windows PC Wi-Fi IP on the right for an instant local Wi-Fi QR Code.',
    netWindowsHostOfflineHint:
      'Windows Wi-Fi Host (port 3000) is not running yet. Run "Start-LightViana-Windows.bat" in your LightViana folder to enable tablet Wi-Fi control.',
    netOpenTestLinkBtn: 'Open',

    pwaInstalled: 'Installed as Standalone App',
    pwaInstallBtn: 'Install App (Windows / Android)',
    pwaIosBtn: 'Install on iPad / iPhone',
    pwaIosModalTitle: 'Install on iPad / iPhone',
    pwaIosStep1Before: '1. Tap the',
    pwaIosStep1Strong: 'Share',
    pwaIosStep1After: 'button in Safari.',
    pwaIosStep2Before: '2. Scroll down and tap',
    pwaIosStep2Strong: 'Add to Home Screen',
    pwaManualHint:
      'Browser menu → Install LightViana (or Add to Home Screen in Android Chrome)',
    offlineBanner: 'Offline Mode — Local lighting engine active',

    channelLabels: {
      movingHead: [
        'Pan',
        'Pan Fine',
        'Tilt',
        'Tilt Fine',
        'Dimmer',
        'Shutter / Strobe',
        'Red',
        'Green',
        'Blue',
        'White',
        'Gobo',
        'Prism',
        'Zoom / Focus',
        'Pan/Tilt Speed',
        'Macro',
        'Control',
      ],
      ledPar: ['Dimmer', 'Red', 'Green', 'Blue', 'White', 'Strobe', 'Macro'],
      blinder: ['Warm Dimmer A', 'Warm Dimmer B', 'Strobe', 'Macro'],
      fogger: ['Smoke Output', 'Fan Speed'],
    },
  },

  'pt-PT': {
    appTitle: 'LightViana DMX — Consola de Iluminação em Direto',
    welcomeSubtitle: 'Controlo de iluminação de palco e consola DMX em direto',
    welcomeEnterBtn: 'Entrar na Consola',
    welcomeQuickBank: 'Banks e Cenas',
    welcomeQuickFixtures: 'Equipamentos & DMX',
    welcomeQuickAiPreset: 'AI Preset',
    welcomeFixturesMeta: (count) => `${count} ${count === 1 ? 'equipamento' : 'equipamentos'}`,
    welcomePresetsMeta: (count) => `${count} ${count === 1 ? 'preset' : 'presets'}`,
    welcomeBanksMeta: (count) => `${count} ${count === 1 ? 'bank' : 'banks'}`,
    welcomeHint: 'Prime Enter para abrir a consola em direto',
    navAriaLabel: 'Secções da consola',
    navLive: 'Consola em Direto',
    navPad: 'PAD',
    navBank: 'Bank',
    navPads: 'Palete & Pads',
    navProgrammer: 'Programador',
    navFixtures: 'Equipamentos & DMX',
    navEdit: 'Edição Direta',
    navAudio: 'Áudio & Sinc.',
    navNetwork: 'Wi-Fi & Dispositivos',
    settingsButton: 'Configurações',
    savePresetButton: 'Guardar Preset',

    settingsTitle: 'Configurações',
    settingsSubtitle: 'Preferências da aplicação e idioma da consola',
    settingsLanguageLabel: 'Idioma da Aplicação',
    settingsLanguageHint: 'Alterna toda a interface entre Português (Portugal) e Inglês.',
    settingsThemeLabel: 'Tema da Consola',
    settingsThemeHint: 'Escolhe uma paleta visual ou um acabamento realista de mesa física.',
    settingsThemeGroupClassic: 'Paletas Clássicas',
    settingsThemeGroupHardware: 'Mesas Físicas (Metal e Textura)',
    settingsThemeNames: {
      'stage-dark': {name: 'Obsidiana Ciano', desc: 'Consola escura clássica com azul ciano'},
      'amber-console': {name: 'Âmbar de Palco', desc: 'Tons quentes para salas escuras'},
      'emerald-matrix': {name: 'Matriz Esmeralda', desc: 'Fundo verde escuro com destaque esmeralda'},
      ultraviolet: {name: 'Ultravioleta', desc: 'Índigo noturno com tons violeta'},
      'crimson-booth': {name: 'Cabine Rubi', desc: 'Vermelho suave para visão noturna'},
      'titanium-studio': {name: 'Titânio Estúdio', desc: 'Grafite mais claro para exterior'},
      'brushed-aluminum': {name: 'Alumínio Escovado', desc: 'Painel anodizado com veio metálico maquinado'},
      'gunmetal-rack': {name: 'Aço Gunmetal', desc: 'Chassi de rack 19" com LEDs laranja de touring'},
      'carbon-desk': {name: 'Fibra de Carbono', desc: 'Trama de carbono com destaques ciano'},
      'analog-walnut': {name: 'Mesa Analógica Nogueira', desc: 'Consola vintage com tons madeira e bronze'},
      'brass-vintage': {name: 'Latão Escovado', desc: 'Bronze escurecido com frisos em latão dourado'},
      'matte-roadcase': {name: 'Roadcase Touring', desc: 'Aço rugoso mate com LEDs verde lima de palco'},
    },
    settingsInterfaceLabel: 'Interface e Toque',
    settingsTabletModeLabel: 'Modo Tátil para Tablet',
    settingsTabletModeHint: 'Desativa a seleção acidental de texto e otimiza os controlos para ecrãs táteis.',
    settingsOn: 'Ativo',
    settingsOff: 'Desligado',
    settingsDone: 'Concluído',
    settingsOfflineLabel: 'Modo Offline e Instalação da App',
    settingsOfflineHint:
      'Equipamentos, presets, scenes, visualizador 3D, motor DMX, sincronização áudio e etiquetas funcionam 100% localmente sem internet.',
    settingsOfflineReady: 'Guardado em cache local para abrir offline',
    settingsOfflineSyncing: 'A preparar cache offline...',
    settingsOfflineConnOnline: 'Rede Disponível',
    settingsOfflineConnOffline: 'Sem Internet (Modo Offline Ativo)',
    settingsBackupLabel: 'Cópia de Segurança e Restauro',
    settingsBackupHint:
      'Descarrega ou repõe todas as alterações: presets, banks, scenes, equipamentos, mapeamentos MIDI e preferências.',
    settingsBackupFilenameLabel: 'Nome do Ficheiro de Backup',
    settingsBackupFilenamePlaceholder: 'ex.: lightviana-evento-2026',
    settingsDownloadBackup: 'Descarregar Backup (.json)',
    settingsUploadBackup: 'Carregar Backup (.json)',
    settingsBackupDownloaded: (p, b, f, filename) =>
      filename
        ? `Backup "${filename}" descarregado (${p} presets, ${b} banks, ${f} equipamentos).`
        : `Backup descarregado (${p} presets, ${b} banks, ${f} equipamentos).`,
    settingsBackupRestored:
      'Backup restaurado com sucesso. Todas as alterações do utilizador foram aplicadas.',
    settingsBackupInvalid:
      'Ficheiro de backup inválido. Seleciona um ficheiro JSON válido do LightViana.',
    settingsResetLabel: 'Reset de Fábrica',
    settingsResetHint:
      'Repõe a aplicação para o estado original de fábrica (apaga presets, scenes, equipamentos e mapeamentos MIDI personalizados).',
    settingsResetBtn: 'Reset de Fábrica',
    settingsResetConfirmPrompt:
      'Tens a certeza? Todos os presets, banks, scenes, equipamentos e mapeamentos MIDI personalizados serão apagados.',
    settingsResetConfirmBtn: 'Confirmar Reset de Fábrica',
    settingsResetCancelBtn: 'Cancelar',
    settingsResetSuccess: 'Aplicação reposta para as definições originais de fábrica.',
    settingsAdminLabel: 'Modo Administrador — Download Completo da App',
    settingsAdminHint:
      'Inicia sessão de administrador para descarregar os pacotes completos e funcionais para Windows e Android.',
    settingsAdminUsernameLabel: 'Nome de Administrador',
    settingsAdminPasswordLabel: 'Palavra-passe',
    settingsAdminUnlockBtn: 'Desbloquear Modo Administrador',
    settingsAdminLockBtn: 'Bloquear',
    settingsAdminUnlockedBadge: (user) => `Desbloqueado (${user})`,
    settingsAdminInvalid: 'Nome ou palavra-passe de administrador incorretos.',
    settingsAdminSessionExpired: 'Sessão de administrador expirada. Inicia sessão novamente.',
    settingsAdminServerOffline:
      'Os downloads de administrador requerem o servidor LightViana ativo (executa Start-LightViana-Windows.bat ou acede pelo URL web).',
    settingsAdminDownloadWindows: 'Download App Windows (.zip)',
    settingsAdminDownloadWindowsExe: 'Download Instalador Windows (.exe)',
    settingsAdminDownloadAndroid: 'Download App Android (.zip)',
    settingsAdminDownloadAndroidOffline: 'Download App Android (Offline)',
    settingsAdminDownloadSourceBackup: 'Backup Completo da App (Código-Fonte + Show .zip)',
    settingsAdminSourceBackupHint:
      'Guarda 100% do código-fonte da aplicação, servidor, equipamentos, presets e o estado atual do espetáculo num único ficheiro ZIP para poderes restaurar ou continuar exatamente a partir deste ponto quando precisares.',
    settingsBackupSourceUnlockBtn: 'Backup Completo da App (.zip) — Desbloquear Admin Abaixo',
    settingsBackupSourceHint:
      'Queres guardar toda a aplicação (código-fonte completo + show) para poderes recomeçar exatamente deste ponto no futuro?',
    settingsAdminPackageHint:
      'Os 4 modelos partilham a mesma versão e incluem a pasta fixtures/. Se o Windows mostrar "Não é possível executar/instalar esta versão no seu PC" (Smart App Control, Modo S, Só Microsoft Store ou SmartScreen), descarrega a "App Windows (.zip)", clica com o botão direito -> "Extrair Tudo..." e executa "Install-LightViana-Windows.bat" (tem 0 ficheiros .exe).',
    settingsAdminReleaseVersionLabel: 'Versão dos 4 downloads',
    settingsAdminNextVersionLabel: 'Próxima versão',
    settingsAdminLastVersionLabel: 'Última transferida',
    settingsAdminBumpVersionBtn: '+ Nova Versão',
    settingsAdminFixturesIncluded: (count) =>
      `Inclui pasta fixtures/ (${count} equipamento${count === 1 ? '' : 's'} salvaguardado${count === 1 ? '' : 's'})`,
    settingsAdminDownloaded: (pkgName) => `Pacote "${pkgName}" descarregado com sucesso.`,
    settingsAdminDownloadError: 'Falha ao gerar o pacote da aplicação.',
    settingsAdminChangeCredsBtn: 'Alterar Nome e Password',
    settingsAdminChangeCredsTitle: 'Alterar Credenciais de Administrador',
    settingsAdminCurrentPasswordLabel: 'Password Atual',
    settingsAdminNewUsernameLabel: 'Novo Nome',
    settingsAdminNewPasswordLabel: 'Nova Password',
    settingsAdminConfirmPasswordLabel: 'Confirmar Nova Password',
    settingsAdminSaveCredsBtn: 'Guardar Alterações',
    settingsAdminCancelCredsBtn: 'Cancelar',
    settingsAdminCredsUpdated: (user) =>
      `Credenciais de administrador atualizadas para "${user}".`,
    settingsAdminPasswordMismatch:
      'A nova password e a confirmação não coincidem.',
    settingsAdminPasswordTooShort:
      'A nova password deve ter pelo menos 6 caracteres.',
    settingsAdminUsernameInvalid:
      'O nome de administrador deve ter entre 2 e 32 caracteres.',
    settingsAdminCurrentPasswordInvalid: 'O nome ou password atual está incorreto.',
    settingsAdminCredsUpdateError:
      'Falha ao atualizar as credenciais de administrador.',
    settingsAdminDefaultActiveHint: (user) =>
      `Utilizador ativo: ${user} (credenciais de origem ativas neste servidor — se alteraste a password antes de um reinício ou nova instalação, entra com a password de origem ou define uma nova abaixo).`,
    settingsAdminCustomActiveHint: (user) =>
      `Nome de administrador ativo: ${user} (sem distinção de maiúsculas/minúsculas).`,
    settingsAdminEnvManagedHint:
      'Este servidor está a usar a password configurada no ambiente (ADMIN_PASSWORD) — alterações antigas feitas na app não persistem após reinícios do servidor. Podes entrar com ela ou alterar a password abaixo.',
    settingsAdminForgotOrChangeBtn: 'Alterar / Redefinir Password',
    settingsAdminModeCurrentTab: 'Password Atual',
    settingsAdminModeLocalResetTab: 'Redefinir Localmente (Windows)',
    settingsAdminModeRecoveryTab: 'Código de Recuperação',
    settingsAdminCurrentUsernameLabel: 'Utilizador Atual',
    settingsAdminRecoveryCodeLabel: 'Código de Recuperação',
    settingsAdminLocalResetHint:
      'Ligação local detetada neste PC Windows: podes definir um novo nome e password de administrador sem precisar da password anterior.',
    settingsAdminRecoveryCodeHint:
      'Introduz o ADMIN_RECOVERY_CODE configurado no servidor para definir uma nova password.',
    settingsAdminInvalidRecoveryCode: 'Código de recuperação inválido.',
    settingsAdminApplyNewPasswordBtn: 'Guardar Nova Password e Entrar',
    settingsAdminManualTitle: 'Manual de Utilizador Ilustrado em PDF (Atualizável)',
    settingsAdminManualHint:
      'Gera um manual PDF com imagens e esquemas reais dos equipamentos DMX atuais, mapa de canais, presets, guia offline/tablet e notas editáveis abaixo.',
    settingsAdminManualVenueLabel: 'Nome do Espetáculo / Local',
    settingsAdminManualOperatorLabel: 'Técnico / Administrador',
    settingsAdminManualNotesLabel: 'Notas Técnicas do Espetáculo',
    settingsAdminManualSaveBtn: 'Guardar Atualização',
    settingsAdminManualDownloadPdfBtn: 'Descarregar Manual PDF com Imagens',
    settingsAdminManualSaved: 'Dados do manual guardados. Pronto para descarregar PDF atualizado.',
    settingsAdminManualPdfReady: (filename) =>
      `Manual de Utilizador PDF "${filename}" descarregado com sucesso.`,

    readoutMaster: 'GERAL',
    readoutBeams: 'BEAMS',
    readoutWash: 'WASH',
    readoutFx: 'FX',
    readoutSmoke: 'FUMO',
    layoutFxDeck: 'Quick Console',
    layoutSplit: 'FX + Faders',
    layoutFaderWing: 'Consola Faders',
    stageShowBtn: 'Mostrar Palco',
    stageHideBtn: 'Ocultar Palco',

    audioMicError:
      'A permissão do microfone foi recusada ou está indisponível. Usa o Sintetizador de Batida ou permite o acesso ao microfone.',

    stageAriaLabel: 'Visualizador de Palco 3D em Direto',
    stageLiveTitle: 'Palco em Direto',
    stageFixturesCount: (c) => `${c} Equipamentos`,
    stageFrozen: 'Congelado',
    stageBlackout: 'Blackout',
    stageChannelPrefix: 'CN',
    stageEditFixture: 'Editar Equipamento',
    stageClose: 'Fechar',
    stageMinimizeBtn: 'Minimizar Palco',
    stageRestoreBtn: 'Restaurar Palco',
    stageExpandBtn: 'Expandir Palco',
    stageCompactBtn: 'Palco Compacto',
    stageSizeLabel: 'Tamanho',
    stageDragResizeTitle: 'Arrasta para ajustar a altura do palco',

    moveFxAriaLabel: 'Motor Move FX',
    moveFxTitle: 'Move FX',
    moveFxSubtitle: 'Geradores de Pan e Tilt',
    statusActive: 'Ativo',
    statusOff: 'Desativado',
    sliderSpeed: 'Velocidade',
    sliderSize: 'Amplitude',
    sliderFan: 'Abertura (Fan)',
    wheelParamsBtn: 'Ajustar FX',
    wheelShowFxBtn: 'Roda FX',
    movePatterns: {
      circle: 'Círculo',
      figure8: 'Figura 8',
      pan_sweep: 'Varredura Pan',
      tilt_wave: 'Onda Tilt',
      cross: 'Cruz X',
      ballyhoo: 'Ballyhoo',
      diamond: 'Diamante',
      snap_home: 'Centro Fixo',
    },

    colorFxAriaLabel: 'Motor Color FX',
    colorFxTitle: 'Color FX',
    colorFxSubtitle: 'Paleta RGBW e sequências',
    livePalette: 'Paleta em Direto',
    slotPrimary: 'Primária',
    slotSecondary: 'Secundária',
    slotAccent: 'Destaque',
    selectColorSlotAria: (s) => `Selecionar cor ${s}`,
    swatchLabel: (s) => `Amostra ${s}`,
    customColor: 'Personalizada',
    setColorAria: (h) => `Definir cor ${h}`,
    sliderFadeSmooth: 'Suavização (Fade)',
    sliderPhaseShift: 'Desfasamento',
    colorWheelTitle: 'Roda de Cores RGB',
    staticColorsLabel: 'Cores Estáticas Diretas',
    staticColorClearHint: 'Carrega de novo na cor ativa para voltar ao FX',
    colorPatterns: {
      rainbow: 'Arco-Íris',
      dual_chase: 'Sequência Dupla',
      pulse_fade: 'Pulso Suave',
      ember: 'Brasa Quente',
      ocean: 'Deriva Oceano',
      sparkle: 'Cintilação',
      split: 'Esq. / Dir.',
      static_wash: 'Wash Estático',
    },

    flashCenterAriaLabel: 'Flash FX e Controlo Geral',
    tempoSync: 'Sinc. de Tempo',
    increaseBpm: 'Aumentar BPM',
    decreaseBpm: 'Diminuir BPM',
    masterDimmerLabel: 'Dimmer Geral (Master)',
    audioPulse: 'Pulso Áudio',
    audioModeOff: 'Desl.',
    audioModeSynth: 'Sint. Batida',
    audioModeMic: 'Mic',
    flashFxTitle: 'Flash FX',
    modeHold: 'Premir',
    modeLatch: 'Fixo',
    flashSmoke: 'Fumo',
    flashBlinder: 'Blinder',
    flashStrobe: 'Strobe',
    flashWow: 'WOW!',
    latchDragTip: 'Arrasta p/ fixar',
    freezeActive: 'Congelado',
    freezeIdle: 'Congelar',
    blackoutActive: 'Blackout Ativo',
    blackoutIdle: 'Blackout',
    strobeRate: 'Frequência Strobe',
    dimmerRailTitle: 'Dimmers',
    dimmerRailReset: '100%',
    panTiltCenter: 'Centro Pan / Tilt',
    centerAction: 'Centrar',
    panTiltPadAria: 'Painel XY de Centro Pan e Tilt',
    beamFxTitle: 'Efeitos de Feixe',
    zoomLabel: 'Zoom',
    goboSpin: 'Rotação Gobo',
    prism3x: 'Prisma 3x',
    irisPulse: 'Pulso Íris',
    uvLight: 'Luz UV',

    faderTooltip: 'Arrasta verticalmente · Duplo clique para repor',

    stripTitle: 'Faders de Dimmer, Color Fade e FX',
    stripSubtitle: 'Geral · Grupos · Velocidade & Fade · Cores por Equipamento',
    stripEquipBtn: 'Cor & Dimmer Equipamento',
    resetDimmers: 'Repor Dimmers',
    fixturesAndColorsArrow: 'Equipamentos & Cores →',
    faderMaster: 'Geral',
    faderMasterSub: 'TODOS',
    faderBeams: 'Beams',
    faderGroupSub: 'GRUPO',
    faderWash: 'Wash',
    faderParBarSub: 'PAR/BAR',
    faderBlinders: 'Blinders',
    faderFxGrpSub: 'GRP FX',
    faderSmoke: 'Fumo',
    faderHazeSub: 'HAZE',
    faderMoveSpd: 'Vel. Mov.',
    faderMoveSize: 'Amp. Mov.',
    faderColorSpd: 'Vel. Cor',
    faderColorFade: 'Color Fade',
    faderEquipBtn: 'EQUIP.',
    faderBeamZoom: 'Zoom Feixe',
    faderOpticSub: 'ÓTICA',
    faderStrobe: 'Strobe',
    faderStrobeHzLabel: 'Strobe Hz',
    faderShiftColor: 'Desf. Cor',
    faderSpreadSub: 'ESPALHAR',
    faderFanMove: 'Fan Mov.',
    faderPhaseSub: 'FASE',
    faderSmoothSub: 'SUAVE',
    faderGlobalSub: 'GLOBAL',
    faderMovingSub: 'MOVING',
    faderHazeOutSub: 'SAÍDA HAZE',
    faderFlashFxSub: 'FLASH FX',
    equipDrawerTitle: 'Cor & Dimmer por Equipamento',
    equipDrawerSubtitle: 'Seleciona qualquer equipamento para mudar a cor em direto',
    autoColorFx: 'Auto Color FX',
    resetAllColors: (c) => `Repor Todas Cores (${c})`,
    closeBtn: 'Fechar',
    setHexOnFixtureAria: (h, n) => `Definir cor ${h} em ${n}`,
    customColorForAria: (n) => `Cor personalizada para ${n}`,
    dimmerFixtureLabel: (n) => `Dimmer ${n}`,
    wingTitle: 'Consola de Faders — Dimmers, Cores e Canais DMX',
    wingSubtitle: 'Faders táteis sincronizados em direto com Windows Art-Net e Tablet Android',
    wingTabGroups: 'Grupos & FX',
    wingTabFixtures: (c) => `Equipamentos & Cor (${c})`,
    wingTabChannels: 'Canais do Equipamento',
    wingTabDmx512: 'Bancos DMX 512',
    wingTabUniverse: 'Monitor Universo',
    universeTitle: 'Monitor em Direto — Universo 1',
    universeSubtitle: 'Leitura hexadecimal e decimal em tempo real nos 512 canais DMX',
    universeFormatBoth: 'DEC + HEX',
    universeFormatDec: 'DEC',
    universeFormatHex: 'HEX',
    universeFilterAll: 'Todos (512)',
    universeFilterActive: 'Ativos (> 0)',
    universeFilterPatched: 'Endereçados',
    universeFilterOverridden: 'Forçados',
    universeSearchPlaceholder: 'Filtrar canal (1-512) ou equipamento...',
    universePauseBtn: 'Pausar Leitura',
    universeResumeBtn: 'Leitura em Direto',
    universeStatsLine: (active, patched, overrides) =>
      `512 ch · ${active} ativos · ${patched} endereçados · ${overrides} forçados`,
    universeEmptyFiltered: 'Nenhum canal DMX corresponde ao filtro atual.',
    universeResetFilters: 'Mostrar Todos os 512 Canais',
    universeUnpatchedLabel: 'Livre',
    universeOverriddenTag: 'OVR',
    universeInspectorChannel: (ch) => `DMX ${String(ch).padStart(3, '0')}`,
    universeInspectorRelease: 'Libertar para FX',
    universeInspectorSetZero: '000 (0x00)',
    universeInspectorSetFull: '255 (0xFF)',
    universeLabelPlaceholder: 'Etiqueta...',
    universeCustomLabelAria: (ch) => `Etiqueta personalizada para o canal DMX ${ch}`,
    universeInspectorLabelAria: (ch) => `Editar etiqueta do canal DMX ${ch}`,
    universeClearLabelAria: (ch) => `Limpar etiqueta do canal DMX ${ch}`,
    universeShiftClickHint: 'Shift+Clique para seleção múltipla',
    universeBulkSelectedSummary: (count, minCh, maxCh) =>
      `${count} canais selecionados · CH ${String(minCh).padStart(3, '0')}–${String(maxCh).padStart(3, '0')}`,
    universeBulkLabelPlaceholder: 'Etiqueta para os canais selecionados...',
    universeBulkLabelAria: 'Etiqueta em massa para os canais DMX selecionados',
    universeBulkApplyBtn: 'Aplicar Etiqueta',
    universeBulkClearLabelsBtn: (count) =>
      count > 0 ? `Limpar Etiquetas (${count})` : 'Limpar Etiquetas',
    universeBulkDeselectBtn: 'Limpar Seleção',
    wingGroupsHeader: 'Dimmers Gerais e de Grupos + Parâmetros do Motor FX em Direto',
    wingColorPerFixArrow: 'Cor & Dimmer por Equipamento →',
    allGroups100: 'Todos Grupos 100%',
    zeroGroups: 'Zerar Grupos',
    blackoutGeneral: 'Blackout Geral',
    blackoutGeneralActive: 'BLACKOUT ATIVO',
    groupFixturesBtn: (count) => (count === 1 ? '1 Equip.' : `Equip. (${count})`),
    groupFixturesStripTitle: 'Faders Individuais dos Equipamentos',
    groupFixturesFilterAll: 'Todos',
    groupFixturesEmptyInGroup: 'Ainda não existem equipamentos instalados neste grupo.',
    groupOpenChannelsTab: 'Separador Canais →',
    groupInlineChannelsTitle: (name, chCount) => `${name} — Todos os ${chCount} Faders da Fixture`,
    fixtureColorFadeDimmerTitle: (n) => `${n} — Cor, Fade & Dimmer`,
    fixedColorBadge: (h) => `Cor Fixa ${h}`,
    followingGlobalColorFx: 'A seguir Color FX global',
    returnToColorFx: 'Voltar ao Color FX',
    clearColorsCount: (c) => `Limpar Cores (${c})`,
    allDimmers100: 'Todos Dimmers 100%',
    unmuteAll: 'Reativar Todos',
    quickPaletteFor: (n) => `Paleta Rápida para ${n}`,
    fixturePaletteTip:
      'Dica: Clica em qualquer equipamento na fila de faders abaixo para trocar a cor ou ajustar os faders RGB / Dimmer individualmente.',
    faderRed: 'Vermelho',
    faderGreen: 'Verde',
    faderBlue: 'Azul',
    btnFixedColor: 'COR FIXA',
    btnColorEdit: 'COR / EDIT',
    btnMute: 'MUDO',
    btnFlash: 'FLASH',
    releaseFixture: (c) => `Libertar Equipamento (${c})`,
    btnRelease: 'LIBERTAR',
    btnAutoFx: 'FX AUTO',
    noFixturesPatched: 'Sem equipamentos endereçados.',
    dmxUpperBanksAria: 'Bancos DMX 512 superiores (257 a 512)',
    releaseAllCount: (c) => `Libertar Todos (${c})`,
    btnRelShort: 'LIB.',
    btnLive: 'DIRETO',

    presetsAriaLabel: 'Presets de Espetáculo',
    presetsTitle: 'Presets (50 Memórias)',
    presetsCount: (c) => `${c}/50 Guardados`,
    presetsHoldToSaveHint: 'Toca para ativar · Mantém premido qualquer slot para guardar',
    presetsEmptySlot: 'Manter p/ Guardar',
    presetsViewPages: 'Memórias 1–50',
    presetsViewAll: 'Só Guardados',
    presetsPrevPageAria: 'Página anterior de 10 presets',
    presetsNextPageAria: 'Página seguinte de 10 presets',
    presetsRenameAria: (n) => `Renomear preset ${n}`,
    presetsRenamePlaceholder: 'Novo nome...',
    presetsSlotSavedFeedback: (slotNum, name) =>
      `"${name}" guardado na memória #${String(slotNum).padStart(2, '0')}`,
    saveCurrentPreset: 'Guardar Atual',
    deletePresetAria: (n) => `Apagar preset ${n}`,
    washInactiveNotice: 'Wash a 0% / Silenciado',
    activateWashBtn: 'Ativar Wash',
    disablePresetFxBtn: 'Desligar Efeitos',
    disablePresetFxTitle: 'Desliga todos os efeitos ativos de movimento, cor, feixe e flash dos presets',
    saveModalTitle: 'Guardar Preset do Espetáculo',
    closeModalAria: 'Fechar janela',
    presetNameLabel: 'Nome do Preset',
    presetNamePlaceholder: 'ex.: Drop Principal Palco',
    cancelBtn: 'Cancelar',
    savePresetBtn: 'Guardar Preset',

    aiPresetBtn: 'Criar com IA',
    aiPresetBtnTitle: 'Abrir o modo IA / Offline para gerar presets e scenes de iluminação automaticamente',
    aiPresetModalTitle: 'Modo Preset / Scene (IA & Offline)',
    aiPresetModalSubtitle:
      'Descreve o ambiente, música ou momento do espetáculo para gerar um Preset ou Scene DMX para os teus equipamentos (funciona Online e Offline)',
    aiPresetPromptLabel: 'Que ambiente ou efeito de iluminação queres criar?',
    aiPresetPromptPlaceholder: 'ex.: Drop techno energético em ciano e magenta com beams rápidos e prisma ativo...',
    aiPresetQuickStylesLabel: 'Sugestões Rápidas',
    aiPresetEnergyLabel: 'Intensidade / Energia',
    aiPresetEnergyCalm: 'Calmo / Ambiente',
    aiPresetEnergyMedium: 'Club / Groove',
    aiPresetEnergyHigh: 'Alto Impacto / Drop',
    aiPresetGenerateBtn: 'Gerar Preset / Scene',
    aiPresetGeneratingBtn: 'A criar...',
    aiPresetRegenerateBtn: 'Gerar Outro',
    aiPresetPreviewLiveBtn: 'Testar no Palco',
    aiPresetSaveApplyBtn: 'Guardar como Preset',
    aiPresetNameLabel: 'Nome do Preset / Scene',
    aiPresetNoteLabel: 'Nota de Desenho de Luz',
    aiPresetRigDetected: (count) => `Adaptado a ${count} equipamento${count === 1 ? '' : 's'} ligado${count === 1 ? '' : 's'}`,
    aiPresetMoveLabel: 'Move FX',
    aiPresetColorLabel: 'Color FX',
    aiPresetBeamLabel: 'Ótica / Feixe',
    aiPresetErrMissingPrompt: 'Descreve primeiro o ambiente pretendido ou escolhe uma sugestão rápida.',
    aiPresetErrOffline: 'Sem ligação à internet — criado localmente em modo Offline para os teus equipamentos.',
    aiPresetErrMissingKey: 'IA Cloud indisponível — criado localmente em modo Offline para os teus equipamentos.',
    aiPresetErrRateLimit: 'IA Cloud ocupada — criado localmente em modo Offline para os teus equipamentos.',
    aiPresetErrGeneric: 'IA Cloud indisponível — criado localmente em modo Offline.',
    aiPresetOfflineBadge: 'Motor Offline Ativo',
    aiPresetCloudBadge: 'IA Cloud Ativa',
    aiPresetPreferOfflineLabel: 'Modo Offline (sem internet)',
    aiPresetBankTargetLabel: 'Bank de Destino (Scene)',
    aiPresetSaveSceneBtn: 'Guardar como Scene',
    aiPresetOfflineReadyHint: 'Funciona 100% offline com os teus equipamentos instalados — guarda como Preset ou diretamente numa Scene de um Bank.',

    bankManagerTitle: 'Bank — Gestor de Scenes',
    bankManagerSubtitle:
      'Cria, organiza e dispara Scenes completas (FX + Dimmers + Cores por Equipamento)',
    undoBtn: 'Anular',
    redoBtn: 'Refazer',
    undoTooltip: (l) => `Anular: ${l} (Ctrl+Z)`,
    undoNothingTooltip: 'Nada para anular (Ctrl+Z)',
    redoTooltip: (l) => `Refazer: ${l} (Ctrl+Y)`,
    redoNothingTooltip: 'Nada para refazer (Ctrl+Y)',
    historyTooltip: 'Ver histórico de alterações da consola e Scenes',
    autoCycleLabel: 'Auto-Sequência:',
    autoCycleManual: 'Manual',
    autoCycleBeats: (b) => `${b} Tempos`,
    newBankBtn: 'Novo Bank',
    historyShortcutHint: 'Histórico de estados para recuperação rápida',
    closeHistoryBtn: 'Fechar histórico',
    historyEmpty:
      'Ainda não existem alterações registadas nesta sessão. Cria, grava, apaga ou ajusta uma Scene para registar estados anteriores.',
    historyBeforePrefix: (l) => `Antes de: ${l}`,
    newBankPlaceholder: 'Nome do Bank (ex.: Bank 3 · Sunset)',
    selectBankColorAria: (h) => `Selecionar cor do bank ${h}`,
    createBankBtn: 'Criar Bank',
    deleteBankTitle: 'Apagar Bank selecionado',
    deleteBankBtn: 'Apagar Bank',
    newScenePlaceholder: (b) => `Nova Scene em ${b}...`,
    sceneTagLabel: 'Etiqueta:',
    sceneTagColorAria: (h) => `Cor de etiqueta da scene ${h}`,
    createSceneBtn: 'Criar Scene (Capturar Look Atual)',
    bankEmptyTextBefore: 'Este Bank ainda não tem Scenes. Ajusta o visual na mesa abaixo e clica em',
    bankEmptyTextStrong: 'Criar Scene (Capturar Look Atual)',
    editSceneSave: 'Guardar',
    sceneCustomColors: (c) => `${c} cores`,
    sceneActive: 'Ativa',
    sceneTrigger: 'Disparar',
    sceneOverwriteTitle: 'Atualizar Scene com o look atual',
    sceneOverwriteBtn: 'Gravar',
    sceneEditTitle: 'Editar nome e etiqueta da Scene',
    sceneDuplicateTitle: 'Duplicar Scene',
    sceneDeleteTitle: 'Apagar Scene',
    bankDeckTitle: 'Mesa de Criação de Scenes (Move FX · Flash · Color FX · Faders)',
    hideFadersBtn: 'Ocultar Faders',
    showFadersBtn: 'Mostrar Faders',
    minimizeFxDeckBtn: 'Minimizar Mesa FX',
    expandFxDeckBtn: 'Expandir Mesa FX',
    undoFeedbackUndone: (l) => `Anulado: ${l}`,
    undoFeedbackRedone: (l) => `Refeito: ${l}`,
    undoFeedbackRestored: (l) => `Restaurado estado anterior a: ${l}`,
    chkTriggerScene: (n) => `Disparar Scene «${n}»`,
    chkCreateBank: (n) => `Criar Bank «${n}»`,
    chkDeleteBank: (n) => `Apagar Bank «${n}»`,
    chkCreateScene: (n) => `Criar Scene «${n}»`,
    chkSaveScene: (n) => `Gravar Scene «${n}»`,
    chkEditScene: (n) => `Editar Scene «${n}»`,
    chkDuplicateScene: (n) => `Duplicar Scene «${n}»`,
    sceneCopySuffix: '(Cópia)',
    chkDeleteScene: (n) => `Apagar Scene «${n}»`,
    chkAdjustMoveFx: 'Ajustar Move FX',
    chkAdjustColorFx: 'Ajustar Color FX',
    chkAdjustFlashFx: 'Ajustar Flash FX',
    chkAdjustBeamFx: 'Ajustar Beam FX',
    chkTapBpm: 'Tap BPM',
    chkAdjustBpm: 'Ajustar BPM',
    chkAdjustMasterDimmer: 'Ajustar Master Dimmer',
    chkAdjustGroupDimmers: 'Ajustar Dimmers de Grupo',
    chkAdjustFixtureDimmer: 'Ajustar Dimmer Equipamento',
    chkResetFixtureDimmers: 'Repor Dimmers dos Equipamentos',
    chkToggleFixtureMute: 'Alternar Mute Equipamento',
    chkUnmuteAllFixtures: 'Remover Mute de Todos os Equipamentos',
    chkChangeFixtureColor: 'Alterar Cor Equipamento',
    chkClearFixtureColors: 'Limpar Cores por Equipamento',
    chkAdjustDmxChannel: (ch) => `Ajustar Canal DMX ${ch}`,
    chkClearManualDmx: 'Limpar Canais DMX Manuais',

    chaseSectionTitle: 'Sequenciador Chase (Cenas DMX)',
    chaseSectionSubtitle: 'Temporizador sem drift com interpolação linear nos canais DMX',
    chaseNewBtn: 'Novo Chase',
    chaseEditBtn: 'Editar Chase',
    chaseDuplicateBtn: 'Duplicar',
    chaseDeleteBtn: 'Apagar',
    chasePlayBtn: 'Reproduzir',
    chasePauseBtn: 'Pausa',
    chaseResumeBtn: 'Retomar',
    chaseStopBtn: 'Parar',
    chasePrevStepAria: 'Passo anterior',
    chaseNextStepAria: 'Passo seguinte',
    chaseTapTempoBtn: 'Tap Tempo',
    chaseSpeedLabel: 'Velocidade',
    chaseUnitBpm: 'BPM',
    chaseUnitMs: 'ms',
    chaseFadeTimeLabel: 'Tempo de Fade',
    chaseSnapLabel: 'Instantâneo',
    chaseDirectionLabel: 'Direção',
    chaseDirForward: 'Normal',
    chaseDirBackward: 'Inverso',
    chaseDirPingPong: 'Ping-Pong',
    chaseDirRandom: 'Aleatório',
    chaseLoopLabel: 'Loop',
    chaseSinglePassLabel: '1 Volta',
    chaseStopBehaviorLabel: 'Ao Parar',
    chaseStopRestore: 'Restaurar Anterior',
    chaseStopBlackout: 'Blackout',
    chaseStatusPlaying: 'A REPRODUZIR',
    chaseStatusPaused: 'EM PAUSA',
    chaseStatusStopped: 'PARADO',
    chaseStepOf: (current, total) => `Passo ${current}/${total}`,
    chaseEmptySeq: 'Ainda não existem Chases. Cria uma sequência a partir das tuas Scenes ou de capturas DMX em direto.',
    chaseNoStepsNotice: 'Adiciona pelo menos um passo para reproduzir este Chase.',
    chaseModalCreateTitle: 'Criar Chase DMX',
    chaseModalEditTitle: 'Editar Chase DMX',
    chaseNameLabel: 'Nome do Chase',
    chaseNamePlaceholder: 'ex.: Sequência Palco Principal',
    chaseSourcesTitle: 'Scenes Disponíveis & DMX Atual',
    chaseCaptureDmxBtn: 'Capturar DMX Atual',
    chaseCaptureDmxHint: 'Guarda os 512 canais DMX atuais como um passo do Chase',
    chaseDmxSnapshotTag: 'Captura DMX',
    chaseMissingSceneTag: 'Scene Removida',
    chaseStepsListTitle: (count) => `Passos da Sequência (${count})`,
    chaseDragReorderHint: 'Arrasta os passos ou usa os botões subir/descer para reordenar',
    chaseCustomDurationPlaceholder: 'Auto',
    chaseDurationLabel: 'Duração (ms)',
    chaseClearDurationTitle: 'Usar velocidade global do Chase',
    chaseMoveUpAria: 'Subir passo',
    chaseMoveDownAria: 'Descer passo',
    chaseRemoveStepAria: 'Remover passo',
    chaseSaveBtn: 'Guardar Chase',
    chaseAddAllBankBtn: '+ Adicionar Bank',
    chaseSearchScenesPlaceholder: 'Filtrar scenes...',
    chaseActiveBannerStop: 'Parar Chase',
    chaseActiveBannerOpen: 'Abrir Sequenciador',
    chaseLiveSnapshotStepName: (n) => `Captura DMX #${n}`,

    dmxMatrixTitle: 'Saída DMX em Direto — Universo 1',
    dmxMatrixSubtitle: 'Matriz de valores em tempo real dos canais 001–512',
    dmxFreeChannel: 'Livre',
    dmxHoverHint: 'Passa o rato sobre qualquer canal para inspecionar o valor DMX',
    patchedFixturesTitle: 'Equipamentos Endereçados',
    totalLabel: 'Total',
    searchFixturesPlaceholder: 'Pesquisar equipamentos...',
    filterAll: 'Todos',
    filterBeams: 'Beams',
    filterWash: 'Wash',
    filterFx: 'FX',
    resetRigBtn: 'Repor Rig',
    noFixtureMatch: 'Nenhum equipamento corresponde ao filtro.',
    clearFiltersBtn: 'Limpar filtros',
    colFixture: 'Equipamento',
    colDmxAddr: 'End. DMX',
    colChannels: 'Canais',
    colInvert: 'Inverter',
    colAction: 'Ação',
    hideChannelMap: 'Ocultar mapa de canais',
    showChannelMap: 'Ver mapa de canais',
    fixtureLibraryTitle: 'Biblioteca de Equipamentos',
    onlineSearchTab: 'Pesquisa Online',
    uploadFileTab: 'Carregar Ficheiro',
    dropProfileHint: 'Larga aqui um ficheiro OFL .json, DMX .csv ou .ssl2',
    selectProfileFileBtn: 'Selecionar .json / .csv / .ssl2',
    samplesLabel: 'Modelos:',
    discardProfileAria: 'Descartar perfil importado',
    dmxModeLabel: 'Modo DMX',
    stageBehaviorLabel: 'Comportamento em Palco',
    qtyLabel: 'Qtd.',
    channelCountLabel: 'Número de Canais',
    patchImportedBtn: (qty, addr) =>
      `Endereçar ${qty > 1 ? `${qty}x ` : ''}no CH ${addr}`,
    quickAddTitle: 'Adicionar Equipamento Rápido',
    quickAddSubtitle: 'Endereça automaticamente no próximo canal DMX livre',
    fixtureProfileLabel: 'Perfil do Equipamento',
    customNameLabel: 'Nome Personalizado',
    customNamePlaceholder: 'ex.: Beam Truss #5',
    nextFreeDmxLabel: 'Próximo Endereço DMX Livre',
    patchToUniverseBtn: 'Endereçar no Universo',
    importUnsupportedErr:
      'Formato não suportado. Carrega um ficheiro OFL .json, DMX .csv ou .ssl2.',
    importReadErr: 'Falha ao ler o perfil do equipamento.',
    importInsufficientChErr: (needed, addr) =>
      `Canais DMX insuficientes no Universo 1 (necessários ${needed}ch a partir do CH ${addr}).`,
    importPatchedNotice: (qty, name, ch, addr) =>
      `Endereçado ${qty}x ${name} (${ch}ch) a partir do CH ${addr}.`,
    downloadFixtureBtn: 'Download',
    downloadFixtureTitle: 'Transferir perfil do equipamento (.json)',
    downloadFixtureAria: (name) => `Transferir fixture ${name}`,
    fixtureDownloadedNotice: (name, fileName) =>
      `Fixture "${name}" transferido como ${fileName}.`,
    modeSwitchOverlapErr: (name, start, end) =>
      `Não é possível mudar para Modo D (10CH): CH ${String(start).padStart(3, '0')}–${String(end).padStart(3, '0')} colide com "${name}". Ajusta o endereço DMX primeiro.`,
    modeSwitchedNotice: (name, modeLabel, start, end) =>
      `"${name}" alterado para ${modeLabel} (CH ${start}–${end}).`,
    fixtureTypeLabels: {
      moving_head: 'Cabeça Móvel Beam',
      led_par: 'Par LED RGBW',
      pixel_bar: 'Barra Pixel LED',
      blinder: 'Blinder de Público',
      fogger: 'Máquina de Fumo / Haze',
    },
    detectSectionTitle: 'Deteção e Verificação do Equipamento',
    detectStatusOk: 'Tudo OK',
    detectStatusWarn: 'Requer Atenção',
    detectStatusErr: 'Erro Detetado',
    detectChannelsRecognized: (mapped, total) => `${mapped}/${total} canais reconhecidos`,
    detectStartAddrLabel: 'Endereço DMX Inicial',
    detectUseFreeAddrBtn: 'Usar Próximo Livre',
    detectChannelMapTitle: 'Mapa de Canais Detetado',
    detectTestFixtureBtn: 'Testar Equipamento (2.5s)',
    detectTestingFixtureBtn: 'A Testar DMX...',
    detectRoleLabels: {
      dimmer: 'Dimmer',
      red: 'Vermelho',
      green: 'Verde',
      blue: 'Azul',
      white: 'Branco',
      amber: 'Âmbar',
      uv: 'UV',
      strobe: 'Strobe',
      macro: 'Programa',
      speed: 'Velocidade',
      pan: 'Pan',
      tilt: 'Tilt',
      unknown: 'Auxiliar',
    },
    fixturesSubTabPatch: 'Equipamentos & DMX',
    fixturesSubTabForge: 'FixtureForge DMX',
    fixturesSubTabExternalApp: 'App Web (Lovable)',
    extAppTitle: 'FixtureForge DMX — Aplicação Web Original',
    extAppSubtitle: 'Acesso direto e janela integrada para https://beam-manual-to-fixture.lovable.app',
    extAppUrlLabel: 'Endereço da Aplicação (URL)',
    extAppUrlPlaceholder: 'https://...',
    extAppApplyUrlBtn: 'Abrir no Painel',
    extAppResetDefaultBtn: 'Repor Link Original',
    extAppOpenNewTabBtn: 'Abrir numa Nova Aba',
    extAppCopyUrlBtn: 'Copiar Link',
    extAppCopiedBtn: 'Copiado',
    extAppReloadFrameBtn: 'Recarregar',
    extAppInvalidUrlErr: 'Introduz um endereço válido começado por http:// ou https://.',
    extAppLovableHint:
      'A executar a versão web publicada em beam-manual-to-fixture.lovable.app. Podes também usar a aba "FixtureForge DMX" ao lado para trabalhar no estúdio integrado diretamente com o Universo DMX do LightViana.',
    extAppPreviewTitle: 'Aplicação Web em Direto',

    padsTitle: 'Equipamentos Ligados — Palete & Pads',
    padsSubtitle: 'Um toque para ligar, desligar ou trocar a cor de cada equipamento ligado',
    padsConnectedCount: (on, total) => `${on}/${total} ligados`,
    padsMasterTitle: 'Palete Geral (Visíveis)',
    padsAllOnBtn: 'Ligar Todos',
    padsAllOffBtn: 'Desligar Todos',
    padsAutoFxBtn: 'Auto Color FX',
    padsFilterAll: 'Todos',
    padsFilterBeam: 'Beams',
    padsFilterWash: 'Wash',
    padsFilterFx: 'FX',
    padsEmptyGroup: 'Sem equipamentos ligados neste grupo.',
    padsStateOn: 'LIGADO',
    padsStateOff: 'DESLIGADO',
    padsAutoFxLabel: 'A seguir Color FX',
    padsFixedColorLabel: (hex) => `Cor ${hex}`,
    padsClearColorBtn: 'Auto FX',
    padsCustomColorAria: (name) => `Escolher cor personalizada para ${name}`,
    padsTogglePowerAria: (name) => `Ligar ou desligar ${name}`,
    padsSelectColorAria: (colorName, targetName) => `Ligar ou desligar ${colorName} em ${targetName}`,
    padsSmokeActiveLabel: 'Fumo / Saída Ativa',
    padsSmokeIdleLabel: 'Em espera (Desligado)',
    padsSmokeHoldBtn: 'Segurar Jato',
    padsMasterColorAria: (colorName) => `Ligar ou desligar ${colorName} nos equipamentos visíveis`,
    padsModeToggle: 'Toque (On/Off)',
    padsModeFlash: 'Flash (Soltar = Off)',
    padsIntensityLabel: 'Intensidade',
    padsIntensityAria: (name) => `Fader de intensidade para ${name}`,
    padsUvPaletteLabel: 'Palete UV',
    padsUvPureLabel: 'UV Puro',
    padsUvDeepLabel: 'UV Profundo',
    padsUvElectricLabel: 'UV Violeta',
    padsUvNeonLabel: 'UV Neon',
    padsUvBadge: 'UV ATIVO',
    padsMasterUvLabel: 'UV Puro (Todos)',
    padsUvSelectAria: (uvLabel, targetName) => `Ligar ou desligar ${uvLabel} em ${targetName}`,
    padsGroupSectionTitle: 'Grupos de Equipamentos',
    padsGroupWashLabel: 'Wash',
    padsGroupWash2Label: 'Wash 2',
    padsGroupBeamsLabel: 'Beams',
    padsGroupBarsLabel: 'Barras',
    padsGroupRotatingBarLabel: 'Barra Rotativa',
    padsGroupSubtitle: (on, total) =>
      total === 0 ? '0 equipamentos' : `${on}/${total} ligados`,
    padsGroupDimmerLabel: 'Dimmer',
    padsGroupDimmerAria: (groupName) => `Fader dimmer para ${groupName}`,
    padsGroupPowerAria: (groupName) => `Ligar ou desligar ${groupName}`,
    padsGroupAssignBtn: 'Equipamentos',
    padsGroupAssignDoneBtn: 'Concluir',
    padsGroupAssignHint: 'Escolha os equipamentos pertencentes a este grupo:',
    padsGroupEmptyHint: 'Sem equipamentos neste grupo — clique em Equipamentos para associar.',
    padsEditColorsBtn: 'Editar Cores',
    padsSaveColorsBtn: 'Guardar Cores',
    padsCancelEditColorsBtn: 'Cancelar',
    padsResetColorsBtn: 'Repor Padrão',
    padsAddColorBtn: 'Adicionar Cor',
    padsColorsSavedNotice: 'Cores guardadas!',
    padsEditColorsHint:
      'Escolhe qualquer cor e edita o nome; depois clica em Guardar Cores para aplicar e salvar a palete.',
    padsColorNamePlaceholder: 'Nome da cor',
    padsRemoveColorAria: (colorName) => `Remover cor ${colorName}`,

    oflTitle: 'Biblioteca Online (Open Fixture Library)',
    oflSearchPlaceholder: 'Pesquisar marca ou modelo (ex.: Chauvet, ADJ, Spot)...',
    oflAllManufacturers: 'Todos os Fabricantes',
    oflRetry: 'Tentar Novamente',
    oflEmpty: 'Nenhum equipamento encontrado para esta pesquisa.',
    oflLoad: 'Carregar',
    oflSearchError: 'Falha ao pesquisar na biblioteca online de equipamentos.',
    oflDownloadError: 'Não foi possível descarregar o perfil do equipamento.',
    oflOnlineOnlyTitle: 'Ligação à Internet Obrigatória',
    oflOnlineOnlyNotice:
      'A pesquisa da Biblioteca de Equipamentos funciona apenas em modo online com internet ativa. O carregamento de ficheiros locais (.json / .csv / .ssl2) e Adicionar Rápido continuam a funcionar offline.',

    rdmTitle: 'Autodiscovery RDM (ANSI E1.20 · Art-RDM)',
    rdmSubtitle:
      'Deteção automática de luminárias RDM na rede Art-Net (UDP 6454) ou via interface USB-DMX/RDM',
    rdmArtNetIp: 'IP Art-Net',
    rdmUni: 'Uni',
    rdmForceFlush: 'Forçar Flush TOD',
    rdmScanning: 'A sondar RDM...',
    rdmDiscoverBtn: 'Procurar Equipamentos RDM',
    rdmScanUsbBtn: 'Sondar USB-RDM',
    rdmNodesLabel: 'Nós Art-Net:',
    rdmRespondersLabel: 'Respondedores RDM:',
    rdmReadyHint:
      'Motor RDM pronto · Envia OpPoll + OpTodRequest + GET:DEVICE_INFO para detetar UIDs automaticamente',
    rdmHideLog: 'Ocultar Log RDM',
    rdmViewLog: (c) => `Ver Log RDM (${c})`,
    rdmLogEmpty: 'Ainda não foram enviados pacotes RDM nesta sessão.',
    rdmActive: 'RDM Ativo',
    rdmUnsupported: 'Sem RDM',
    rdmEmptyResponded: 'Nenhum equipamento RDM respondeu nesta sondagem.',
    rdmEmptyIdle: 'Nenhum equipamento RDM sondado nesta sessão.',
    rdmEmptyHintBefore:
      'Liga o teu nó Art-Net/RDM à mesma rede Wi-Fi/Ethernet (ou seleciona um adaptador USB-DMX com suporte RDM) e clica em',
    rdmEmptyHintAfter: 'para descobrir UIDs, modelos e canais DMX automaticamente.',
    rdmAutoResolve: 'Resolver conflitos de canais DMX automaticamente ao importar',
    rdmImportNew: (c) => `Importar ${c} Novo${c > 1 ? 's' : ''} para Patch`,
    rdmImportAll: (c) => `Importar Todos (${c})`,
    rdmColUid: 'UID RDM',
    rdmColFixtureMfg: 'Equipamento / Fabricante',
    rdmColCategory: 'Categoria',
    rdmColFootprint: 'Pegada',
    rdmColDmxAddr: 'End. DMX',
    rdmColActions: 'Ações',
    rdmConflictTitle: 'Sobreposição com equipamento já endereçado',
    rdmIdentifying: 'A identificar',
    rdmIdentify: 'Identificar',
    rdmPatched: 'Endereçado',
    rdmPatch: 'Endereçar',
    rdmNoticeSetAddr: (addr, uid) =>
      `Enviado SET:DMX_START_ADDRESS (${addr}) para UID ${uid}.`,
    rdmNoticeAdded: (name, uid, addr) =>
      `Adicionado "${name}" (UID ${uid}) no CH ${addr}.`,
    rdmNoticePatchedMulti: (c) =>
      `${c} equipamento${c > 1 ? 's' : ''} RDM endereçado${c > 1 ? 's' : ''} no Universo 1.`,
    rdmSerialUnsupportedErr:
      'Web Serial DMX/RDM requer Chrome ou Edge num contexto seguro (HTTPS ou localhost).',
    rdmSerialCancelErr: 'Seleção de porta USB-DMX/RDM cancelada ou indisponível.',
    rdmServerRequiredNotice:
      'A sondagem RDM por rede Art-Net UDP requer o servidor LightViana ativo. Podes continuar a usar Sondar USB-RDM diretamente.',

    liveEditNoFixtures:
      'Ainda não existem equipamentos endereçados. Adiciona primeiro um equipamento em Equipamentos & DMX.',
    selectFixtureTitle: 'Selecionar Equipamento',
    manualControlCount: (c) =>
      `${c} equipamento${c > 1 ? 's' : ''} em controlo manual`,
    allFollowingFx: 'Todos os equipamentos a seguir o motor FX',
    releaseAllBtn: 'Libertar Todos',
    liveEditTitleSuffix: 'Edição Direta',
    liveEditSubtitle: 'Substitui o Move FX e o Color FX para este equipamento em tempo real',
    manualControlActive: 'Controlo Manual Ativo',
    enableManualControl: 'Ativar Controlo Manual',
    manualPanTiltLabel: 'Posição Manual Pan / Tilt',
    fixtureDimmerLabel: 'Dimmer do Equipamento',
    fixtureColorLabel: 'Cor do Equipamento',
    liveEditTip:
      'Dica: Clica diretamente em qualquer equipamento no visualizador Palco em Direto acima para o selecionar aqui de imediato.',

    audioEngineTitle: 'Motor de Batida Áudio',
    audioEngineSubtitle:
      'Sincroniza dimmers e pulsos de cor com áudio em direto ou sintetizador interno',
    clockOnly: 'Apenas Relógio',
    testBeatSynth: 'Sintetizador de Batida',
    liveMic: 'Microfone em Direto',
    beatSensitivity: 'Sensibilidade de Batida',
    hwBackupTitle: 'Hardware & Cópia do Espetáculo',
    hwBackupSubtitle:
      'Liga adaptadores USB-DMX, consolas MIDI ou exporta ficheiros do espetáculo e MIDI',
    usbDmxOutput: 'Saída Série USB-DMX',
    connectDmxBtn: 'Ligar DMX',
    dmxDisconnected: 'Desligado',
    dmxUnsupported: 'Web Serial DMX requer Chrome ou Edge em HTTPS.',
    dmxConnected: 'Ligado (250 kbps DMX-512)',
    dmxCancelled: 'Seleção de porta cancelada ou indisponível.',
    usbDmxTitle: 'Saída Hardware USB-DMX (DOREMiDi / FTDI)',
    usbDmxSubtitle:
      'Transmissão DMX-512 real a 250 kbps com BREAK + MAB via Web Serial',
    usbDmxConnectBtn: 'Ligar USB-DMX',
    usbDmxDisconnectBtn: 'Desligar',
    usbDmxConnectingBtn: 'A ligar...',
    usbDmxTestBtn: 'Testar Sinal (Branco)',
    usbDmxTestingBtn: 'Parar Teste',
    usbDmxStatusDisconnected: 'Desligado — liga o cabo USB-DMX e seleciona a porta COM',
    usbDmxStatusConnecting: 'A abrir porta série 250 kbps 8N2...',
    usbDmxStatusStreaming: (fps, frames) =>
      `A transmitir DMX-512 · ${fps} fps · ${frames} tramas`,
    usbDmxProtocolLabel: 'Protocolo do Cabo / Método BREAK',
    usbDmxProtoOpenBreak: 'DOREMiDi / FTDI Open DMX (Signal BREAK)',
    usbDmxProtoOpenBaud: 'Open DMX Alternativo (Baud-Drop 57600)',
    usbDmxProtoEnttecPro: 'Enttec DMX USB Pro (Bufferizado)',
    usbDmxFootprintLabel: 'Canais por Trama DMX',
    usbDmxFallbackBaudNotice:
      'O driver não aceitou Signal BREAK nativo — alternado automaticamente para o modo Baud-Drop 57600.',
    usbDmxDriversToggle: 'Drivers e Resolução de Problemas (DOREMiDi / SHEHDS)',
    usbDmxDriverTitle: 'Guia de Drivers e Ligação (Windows / macOS / SHEHDS Par)',
    usbDmxDriverStep1:
      '1. Drivers Windows: O cabo DOREMiDi USB-DMX usa chip FTDI. Se não aparecer nenhuma porta COM, instala os Drivers FTDI VCP oficiais e volta a ligar o cabo até surgir "USB Serial Port (COMx)" no Gestor de Dispositivos.',
    usbDmxDriverStep2:
      '2. Libertar Porta COM: Fecha outros programas DMX (QLC+, FreeStyler, DMXControl) ou outros separadores do navegador que estejam a usar o cabo antes de clicar em Ligar.',
    usbDmxDriverStep3:
      '3. Navegador: Usa Chrome ou Edge no computador em http://localhost:3000 (via Start-LightViana-Windows.bat) ou numa janela HTTPS independente. Iframes embutidos e telemóveis Android não suportam Web Serial USB.',
    usbDmxDriverStep4:
      '4. SHEHDS 18x18W Par: Define o visor do projetor para d001 (modo 10CH) ou A001 (modo 6CH) igual ao perfil em Equipamentos & DMX e clica em Testar Sinal.',
    usbDmxFtdiLinkLabel: 'Descarregar Drivers FTDI VCP Oficiais',
    usbDmxErrUnsupported:
      'Web Serial não está disponível neste navegador. Abre o LightViana no Chrome ou Edge para computador (Windows/macOS/Linux).',
    usbDmxErrIframe:
      'Esta pré-visualização em iframe bloqueia o acesso direto à porta USB Série. Abre o LightViana numa janela independente do Chrome/Edge ou executa Start-LightViana-Windows.bat (http://localhost:3000).',
    usbDmxErrPortBusy:
      'Não foi possível abrir a porta USB-DMX (porta ocupada ou driver bloqueado). Fecha o QLC+/FreeStyler/outros separadores, desliga e volta a ligar o cabo e confirma os drivers FTDI VCP.',
    usbDmxErrDriverHint:
      'O driver série rejeitou a configuração DMX 250 kbps 8N2. Instala os drivers FTDI VCP ou experimenta o modo Open DMX Alternativo (Baud-Drop 57600).',
    usbDmxErrCancelled: 'Seleção da porta USB-DMX cancelada.',
    usbDmxErrDisconnected: 'O cabo USB-DMX foi desligado ou perdeu ligação.',
    usbDmxErrUnknown: (detail) => `Erro USB-DMX: ${detail}`,
    midiInputTitle: 'Entrada Controlador MIDI',
    scanMidiBtn: 'Procurar MIDI',
    midiUnsupported: 'A API Web MIDI não é suportada neste navegador.',
    midiDenied: 'Permissão MIDI recusada pelo navegador.',
    midiNotScanned: 'Não sondado',
    midiReadySummary: (d, b) =>
      `${d} controlador${d > 1 ? 'es' : ''} pronto${d > 1 ? 's' : ''} · ${b} associação${b === 1 ? '' : 'ões'}`,
    midiNoHwSummary: (b) =>
      `Nenhum hardware MIDI detetado via USB · ${b} associação${b === 1 ? '' : 'ões'}`,
    exportShowBtn: 'Exportar Show',
    importShowBtn: 'Importar Show',

    midiTitle: 'Mapeamento de Controlador MIDI',
    midiSubtitle:
      'Associa faders, potenciómetros e pads USB MIDI externos aos dimmers gerais, submasters de grupo e FX em todas as vistas',
    midiFilterDeviceAria: 'Filtrar dispositivo de entrada MIDI',
    midiAllInputs: (c) => `Todas as Entradas MIDI (${c})`,
    midiDisconnectedTag: '(Desligado)',
    midiStandardMap: 'Mapa CC Padrão',
    midiClearAll: 'Limpar Tudo',
    midiStatusUnsupported: 'A API Web MIDI requer Chrome, Edge ou Chromium no computador',
    midiStatusDenied: 'Permissão de acesso MIDI recusada pelo navegador',
    midiStatusActive: (i, b) =>
      `${i} entrada${i > 1 ? 's' : ''} MIDI ativa${i > 1 ? 's' : ''} · ${b} mapeamento${b === 1 ? '' : 's'} guardado${b === 1 ? '' : 's'}`,
    midiStatusReady: (b) =>
      `Web MIDI Pronto · Nenhum controlador USB detetado · ${b} mapeamento${b === 1 ? '' : 's'} guardado${b === 1 ? '' : 's'}`,
    midiStatusIdle: (b) =>
      `Clica em Procurar MIDI para inicializar controladores USB · ${b} mapeamento${b === 1 ? '' : 's'} guardado${b === 1 ? '' : 's'}`,
    midiLastInput: 'Última entrada:',
    midiMonitorHint: 'Move um fader MIDI ou prime um pad no controlador para monitorizar',
    midiLearnActive: 'MIDI Learn Ativo:',
    midiLearnPrompt: 'Move um fader, roda um encoder ou prime um pad no controlador para associar',
    midiCancelEsc: 'Cancelar (Esc)',
    midiTabAll: (c) => `Todos (${c})`,
    midiTabDimmers: 'Geral & Grupos (5)',
    midiTabTriggers: 'Disparos FX (12)',
    midiTabParams: 'Parâmetros FX (7)',
    midiTabAssigned: (c) => `Associados (${c})`,
    midiSearchPlaceholder: 'Filtrar alvos...',
    midiClearSearchAria: 'Limpar pesquisa',
    midiNoBindingsTitle: 'Ainda não existem associações MIDI configuradas',
    midiNoMatchTitle: 'Nenhum controlo corresponde ao filtro atual',
    midiNoBindingsHint:
      'Muda para Todos e clica em Aprender MIDI em qualquer dimmer ou efeito FX, ou carrega o Mapa CC Padrão.',
    midiNoMatchHint: 'Limpa o texto de pesquisa ou o filtro de categoria para ver todos os controlos.',
    midiShowAllBtn: 'Mostrar Todos',
    midiColTarget: 'Alvo na Consola',
    midiColLiveState: 'Estado Atual',
    midiColAssignment: 'Atribuição MIDI',
    midiColBehavior: 'Comportamento',
    midiColActions: 'Ações',
    midiMsgTypeLabel: 'Tipo Msg',
    midiMsgCc: 'CC (Control Change)',
    midiMsgNote: 'Nota On/Off',
    midiMsgPitchBend: 'Pitch Bend (14-bit)',
    midiChannelLabel: 'Canal',
    midiAnyChannel: 'Qualquer (1–16)',
    midiDoneBtn: 'Concluir',
    midiUnassigned: 'Por associar',
    midiInverted: 'Invertido',
    midiNormal: 'Normal',
    midiListening: 'A escutar...',
    midiLearnBtn: 'Aprender MIDI',
    midiEditTitle: 'Editar CC/Nota manualmente',
    midiEditBtn: 'Editar',
    midiLiveStateActive: 'ATIVO',
    midiLiveStateLive: 'DIRETO',
    midiLiveStateFrozen: 'CONGELADO',
    midiModeLabels: {
      fader: 'Fader (0–100%)',
      momentary: 'Premir Momentâneo',
      toggle: 'Alternar Ligar/Desligar',
      trigger: 'Disparo Único',
    },
    xtouchTitle: 'Ligação Behringer X-Touch',
    xtouchSubtitle:
      'Controlo USB MIDI bidirecional com faders motorizados, proteção de toque, anéis LED, ecrãs LCD coloridos e visor de BPM em direto',
    xtouchBadgeDetected: (family) => `${family} Ligada`,
    xtouchBadgeReady: 'Protocolo Pronto',
    xtouchBadgeOff: 'Desativado',
    xtouchTestBtn: 'Testar Hardware',
    xtouchTestSent: 'Teste Enviado à X-Touch',
    xtouchTestNoOut: 'Sem Porta MIDI Out',
    xtouchModeMcu: 'X-Touch (MCU Motorizado)',
    xtouchModeMcuDesc:
      'Mackie Control nativo: 9 faders motorizados, 8 encoders V-Pot, REC/SOLO/MUTE, transporte e ecrãs LCD',
    xtouchModeCompact: 'X-Touch Compact (CC)',
    xtouchModeCompactDesc:
      'Modo Standard MIDI no Canal 1: faders CC 1–9 bidirecionais, encoders e botões de palco',
    xtouchModeMini: 'X-Touch Mini (Ch 11)',
    xtouchModeMiniDesc:
      'Modo Standard Layer A no Canal 11: 8 encoders rotativos, fader principal e 16 botões LED',
    xtouchModeOff: 'Desativado (MIDI Genérico)',
    xtouchModeOffDesc:
      'Desativa o protocolo nativo X-Touch e usa apenas o mapeamento manual MIDI Learn abaixo',
    xtouchOutputLabel: 'Porta MIDI Output (Feedback Motorizado)',
    xtouchOutputAuto: 'Deteção Automática X-Touch',
    xtouchOutputNone: 'Desativado (Só Entrada)',
    xtouchOptFeedback: 'Feedback Motor',
    xtouchOptTouchGuard: 'Proteção Toque',
    xtouchOptLcd: 'Ecrãs LCD',
    xtouchOptColors: 'Cores LCD',
    xtouchOptBpm: 'BPM no Visor',
    xtouchMapTitle: 'Mapa ao Vivo da Mesa — 8 Canais + Master (MCU)',
    xtouchGuideTitle: 'Configuração Rápida:',
    xtouchGuideBody:
      'Na Behringer X-Touch, mantém premido o botão Select do Canal 1 ao ligar, roda o encoder 1 para escolher MC (Mackie Control) e o encoder 2 para USB, depois prime Select do Canal 1 novamente para guardar. Usa Chrome ou Edge para suporte Web MIDI + SysEx dos ecrãs LCD.',
    korgTitle: 'Korg Pa4X — Luzes Automáticas MIDI',
    korgSubtitle:
      'Aciona todas as luzes automaticamente a partir dos midifiles (bateria, baixo e melodia) e muda tudo para branco quando o MIDI termina',
    korgStatusOff: 'Desativado',
    korgStatusWaiting: 'À Espera de Midifile',
    korgStatusDetected: (family) => `${family} Pronto`,
    korgStatusPlaying: 'A Tocar · Sync MIDI',
    korgStatusDemo: 'Simulação Ativa',
    korgStatusEndedWhite: 'MIDI Terminou · Luz Branca',
    korgEnableBtn: 'Ativar Auto-Light',
    korgEnabledBtn: 'Auto-Light Ativo',
    korgTestPlayBtn: 'Testar Batida MIDI',
    korgTestWhiteBtn: 'Testar Fim (Branco)',
    korgInputLabel: 'Porta MIDI de Entrada (Korg)',
    korgInputAuto: 'Auto-Detetar Korg Pa4X',
    korgInputAll: 'Todas as Entradas (exceto X-Touch)',
    korgNotesLabel: 'NOTAS',
    korgSensitivityLabel: 'Sensibilidade de Reação',
    korgWhiteLevelLabel: 'Intensidade Branco Final',
    korgOptWhiteOnEnd: 'Branco ao Terminar',
    korgOptAutoBpm: 'BPM via MIDI Clock',
    korgOptAutoColors: 'Mudar Cores Sozinho',
    korgOptDrumFlashes: 'Flashes Tarola/Pratos',
    korgOptStopMoveOnEnd: 'Parar Movimento no Fim',
    korgIdleTimeoutLabel: 'Fim Automático',
    korgGuideTitle: 'Configuração Korg Pa4X:',
    korgGuideBody:
      'Liga o Korg Pa4X por cabo USB MIDI ao computador. No teclado vai a Global → MIDI → MIDI Out e envia as pistas do Player (em especial o Canal 10 da Bateria) para USB, ativando Clock Send para sincronizar o BPM. Assim que o midifile parar ou terminar, todas as luzes passam automaticamente para branco.',
    midiTargets: {
      master_dimmer: {
        label: 'Dimmer Geral (Master)',
        categoryLabel: 'Geral',
        description: 'Dimmer global de saída da consola (0–100%)',
      },
      group_beam: {
        label: 'Grupo: Beams',
        categoryLabel: 'Dimmer de Grupo',
        description: 'Submaster do grupo de cabeças móveis e beams',
      },
      group_wash: {
        label: 'Grupo: Wash / Pars',
        categoryLabel: 'Dimmer de Grupo',
        description: 'Submaster de pares LED e wash',
      },
      group_fx: {
        label: 'Grupo: FX / Barras',
        categoryLabel: 'Dimmer de Grupo',
        description: 'Submaster de barras pixel e equipamentos de efeito',
      },
      group_smoke: {
        label: 'Grupo: Fumo / Haze',
        categoryLabel: 'Dimmer de Grupo',
        description: 'Nível contínuo da máquina de fumo / haze',
      },
      fx_strobe: {
        label: 'Flash: Strobe',
        categoryLabel: 'Disparo FX',
        description: 'Disparo rápido de strobe branco',
      },
      fx_blinder: {
        label: 'Flash: Blinder',
        categoryLabel: 'Disparo FX',
        description: 'Sobrepor blinder máximo ao público',
      },
      fx_smoke: {
        label: 'Flash: Jato de Fumo',
        categoryLabel: 'Disparo FX',
        description: 'Disparo momentâneo da máquina de fumo',
      },
      fx_blackout: {
        label: 'Alternar: Blackout',
        categoryLabel: 'Disparo FX',
        description: 'Silenciar toda a saída dimmer DMX',
      },
      fx_freeze: {
        label: 'Alternar: Congelar',
        categoryLabel: 'Disparo FX',
        description: 'Congelar a trama DMX atual',
      },
      fx_tap_bpm: {
        label: 'Disparo: Tap BPM',
        categoryLabel: 'Disparo FX',
        description: 'Deteção manual de tempo (Tap Tempo)',
      },
      fx_move_toggle: {
        label: 'Motor: Move FX Ligar/Desl.',
        categoryLabel: 'Disparo FX',
        description: 'Ativar ou pausar o gerador de movimento',
      },
      fx_color_toggle: {
        label: 'Motor: Color FX Ligar/Desl.',
        categoryLabel: 'Disparo FX',
        description: 'Ativar ou pausar o gerador de cor',
      },
      fx_gobo_spin: {
        label: 'Beam FX: Rotação Gobo',
        categoryLabel: 'Disparo FX',
        description: 'Alternar rotação de gobos nas cabeças móveis',
      },
      fx_prism: {
        label: 'Beam FX: Prisma 3 Faces',
        categoryLabel: 'Disparo FX',
        description: 'Dividir feixe através de prisma',
      },
      fx_iris_pulse: {
        label: 'Beam FX: Pulso Íris',
        categoryLabel: 'Disparo FX',
        description: 'Pulso de íris sincronizado com a batida',
      },
      fx_uv_mode: {
        label: 'Beam FX: Luz UV',
        categoryLabel: 'Disparo FX',
        description: 'Modo ultravioleta profundo',
      },
      fx_move_speed: {
        label: 'Move FX: Velocidade',
        categoryLabel: 'Parâmetro FX',
        description: 'Velocidade de movimento Pan/Tilt (0–100%)',
      },
      fx_move_size: {
        label: 'Move FX: Amplitude',
        categoryLabel: 'Parâmetro FX',
        description: 'Amplitude da varredura de movimento (0–100%)',
      },
      fx_color_speed: {
        label: 'Color FX: Velocidade',
        categoryLabel: 'Parâmetro FX',
        description: 'Ritmo da sequência de cores (0–100%)',
      },
      fx_color_fade: {
        label: 'Color FX: Suavização (Fade)',
        categoryLabel: 'Parâmetro FX',
        description: 'Suavidade da transição RGB (0–100%)',
      },
      fx_color_shift: {
        label: 'Color FX: Desfasamento',
        categoryLabel: 'Parâmetro FX',
        description: 'Desfasamento de cor entre equipamentos (0–100%)',
      },
      fx_beam_zoom: {
        label: 'Beam FX: Zoom / Abertura',
        categoryLabel: 'Parâmetro FX',
        description: 'Ângulo de abertura do feixe (0–100%)',
      },
      fx_strobe_rate: {
        label: 'Flash FX: Frequência Strobe',
        categoryLabel: 'Parâmetro FX',
        description: 'Frequência de disparo do strobe (2–24 Hz)',
      },
    },

    wifiPairingTitle: 'Ligação Wi-Fi Windows ↔ Tablet Android',
    wifiPairingSubtitle: 'Sincronização WebSocket em tempo real através do teu router Wi-Fi local',
    syncConnected: 'Sincronizado em Direto',
    syncConnecting: 'A ligar...',
    syncReconnecting: 'A religar...',
    syncStandalone: 'Modo Autónomo Offline',
    standaloneNetworkNotice:
      'A correr diretamente a partir de uma pasta local (file://). O motor de iluminação, visualizador, presets e backups funcionam localmente. Executa Start-LightViana-Windows.bat para sincronização Wi-Fi com tablet e Art-Net UDP.',
    refreshWifiAria: 'Atualizar endereços Wi-Fi',
    generatingQr: 'A gerar QR...',
    scanQrHint: 'Lê com a câmara do Tablet Android',
    tabletUrlLabel: 'URL Wi-Fi para Tablet Android',
    detectingIp: 'A detetar IP local...',
    copiedBtn: 'Copiado',
    copyBtn: 'Copiar',
    detectedLanIps: 'IPs LAN detetados:',
    roomCodeLabel: 'Código da Sala',
    joinBtn: 'Entrar',
    deviceNameLabel: 'Nome deste Dispositivo',
    roleWindows: 'PC Windows',
    roleAndroid: 'Tablet Android',
    roleWeb: 'Web',
    tabletModeOn: 'Modo Tátil Tablet: Ativo',
    tabletModeOff: 'Modo Tátil Tablet: Desligado',
    connectedDevicesIn: (r) => `Dispositivos Ligados em ${r}`,
    onlineCount: (c) => `${c} online`,
    waitingDevices: 'À espera de dispositivos...',
    thisDeviceTag: '(Este dispositivo)',
    artNetTitle: 'Saída Art-Net DMX (Windows)',
    artNetSubtitle: 'Envia pacotes UDP ArtDmx de 512 canais reais na porta 6454',
    artNetTransmitting: 'A Transmitir',
    artNetDisabled: 'Desativado',
    artNetIpLabel: 'IP de Destino / Broadcast',
    artNetUniLabel: 'Universo',
    artNetPacketsSent: (c) => `Pacotes enviados: ${c}`,
    artNetApplyBtn: 'Aplicar Art-Net',
    installTitle: 'Instalação 1-Clique Windows & Android',
    installSubtitle: 'Cria um ficheiro .exe para Windows ou instala diretamente no Android com 1 toque',
    createWindowsExeBtn: 'Criar Instalador Windows (.exe)',
    creatingWindowsExeBtn: 'A criar .EXE...',
    downloadAndroidOfflineBtn: 'Descarregar App Android (Offline)',
    downloadBatBtn: 'Descarregar .BAT Windows',
    exeCreatedSuccess: (filename) =>
      `"${filename}" criado — executa com 1 clique no Windows para instalar e criar atalho no Ambiente de Trabalho.`,
    exeServerRequiredErr:
      'Criar o ficheiro .exe requer o servidor LightViana ativo (não disponível em modo file://).',
    exeBuildFailedErr: 'Falha ao gerar o instalador .exe para Windows.',
    installAndroidNote:
      'Nota: o Android não executa ficheiros .exe (exclusivos do Windows). No Android, lê o código QR no Chrome e toca em "Instalar Aplicação" (1 toque) ou descarrega a app offline.',
    installStep1Before: '1. No PC Windows: executa o ficheiro',
    installStep1After: '(instalação automática com atalho no Ambiente de Trabalho) ou Start-LightViana-Windows.bat.',
    installStep2: '2. Liga o PC Windows e o Tablet Android à mesma rede Wi-Fi.',
    installStep3Before: '3. Lê o código QR acima no Chrome do Android e toca em',
    installStep3Strong: 'Instalar Aplicação / Adicionar ao ecrã principal',
    installStep3After: 'para controlo DMX sem fios em ecrã inteiro.',
    netSettingsCardTitle: 'Configurações da Aplicação',
    netSettingsCardSubtitle: 'Escolhe o idioma de apresentação de toda a consola',
    netHostConnectTitle: 'Ligar Tablet ao PC Windows por IP Wi-Fi',
    netHostIpLabel: 'IP ou URL do PC Windows',
    netHostIpPlaceholder: 'ex.: 192.168.1.50 ou 192.168.1.50:3000',
    netConnectHostBtn: 'Ligar',
    netClearHostBtn: 'Desligar',
    netOpenHttpConsoleBtn: 'Abrir Consola Wi-Fi Local',
    netMixedContentHint:
      'Esta página está aberta em HTTPS e o navegador bloqueia ligações locais http://. Toca abaixo para abrir diretamente a consola Wi-Fi do PC Windows no tablet.',
    netPushShowBtn: 'Sincronizar Show para Rede',
    netPushedShowFeedback: 'Show sincronizado!',
    netSelectLanIpHint: 'Toca num IP Wi-Fi abaixo se o PC tiver vários adaptadores de rede:',
    netRemoteFullControlActive:
      'Controlo Remoto Total via Wi-Fi Ativo — todos os faders, Palete & Pads, Bank/Scene, Equipamentos, Edição Direta, Batida Áudio e Teste DMX controlam o PC Windows em direto.',
    netHostUsbDmxBadge: 'USB-DMX Ativo',
    netQrModeLan: 'Host Wi-Fi Local (Imediato)',
    netQrModeCloud: 'App Pública Partilhada',
    netQrModeManual: 'IP Manual do PC Windows',
    netQrBlockedDevTitle: 'Link de pré-visualização bloqueado no telemóvel',
    netQrBlockedDevHint:
      'O link privado ais-dev exige sessão Google e fica bloqueado a pensar em telemóveis Android. Abre o LightViana no Windows (atalho no Ambiente de Trabalho ou Start-LightViana-Windows.bat) ou escreve o IP Wi-Fi do PC Windows ao lado para gerar o QR Code local imediato.',
    netWindowsHostOfflineHint:
      'O Servidor Wi-Fi do Windows (porta 3000) ainda não está ativo. Executa "Start-LightViana-Windows.bat" na pasta do LightViana para o tablet controlar o Windows via Wi-Fi.',
    netOpenTestLinkBtn: 'Abrir',

    pwaInstalled: 'Instalada como Aplicação Independente',
    pwaInstallBtn: 'Instalar Aplicação (Windows / Android)',
    pwaIosBtn: 'Instalar no iPad / iPhone',
    pwaIosModalTitle: 'Instalar no iPad / iPhone',
    pwaIosStep1Before: '1. Toca no botão',
    pwaIosStep1Strong: 'Partilhar',
    pwaIosStep1After: 'no Safari.',
    pwaIosStep2Before: '2. Desliza para baixo e toca em',
    pwaIosStep2Strong: 'Adicionar ao Ecrã Principal',
    pwaManualHint:
      'Menu do navegador → Instalar LightViana (ou Adicionar ao Ecrã Principal no Android Chrome)',
    offlineBanner: 'Modo Offline — Motor de iluminação local ativo',

    channelLabels: {
      movingHead: [
        'Pan',
        'Pan Fino',
        'Tilt',
        'Tilt Fino',
        'Dimmer',
        'Obturador / Strobe',
        'Vermelho',
        'Verde',
        'Azul',
        'Branco',
        'Gobo',
        'Prisma',
        'Zoom / Foco',
        'Vel. Pan/Tilt',
        'Macro',
        'Controlo',
      ],
      ledPar: ['Dimmer', 'Vermelho', 'Verde', 'Azul', 'Branco', 'Strobe', 'Macro'],
      blinder: ['Dimmer Quente A', 'Dimmer Quente B', 'Strobe', 'Macro'],
      fogger: ['Saída Fumo', 'Vel. Ventoinha'],
    },
  },
};
