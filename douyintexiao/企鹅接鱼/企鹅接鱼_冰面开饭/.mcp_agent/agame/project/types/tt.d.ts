declare namespace tt {
    interface Point {
        x: number;
        y: number;
    }

    interface Rect {
        x: number;
        y: number;
        width: number;
        height: number;
    }

    interface SystemInfo {
        screenWidth: number;
        screenHeight: number;
        windowWidth: number;
        windowHeight: number;
        devicePixelRatio: number;
        pixelRatio: number;
        deviceOrientation: string;
        system: string;
        platform: string;
        language: string;
        safeArea: {
            top: number;
            bottom: number;
            left: number;
            right: number;
            width: number;
            height: number;
        };
        SDKVersion: string;
    }

    function getSystemInfoSync(): SystemInfo;
    function createImage(): HTMLImageElement;
    function createCanvas(): HTMLCanvasElement;
    /**
     * 同步加载自定义字体，成功时返回可用于 Canvas 2D context.font 的字体 familyId。
     * 仅在宿主提供字体加载能力时可用；可通过 typeof tt.loadFont === 'function' 检查。
     * @param path 游戏包内、已在资源清单中声明的相对路径，不允许外链或包外路径。
     * @param mode 'native' 使用宿主原生字体注册；省略或其他字符串使用字体字节加载。
     * @returns 路径校验通过后，SDK 字体读取或注册成功时返回 familyId，失败时返回 null；使用前需判空。
     * @throws AGame 安全代理的路径校验失败时抛出异常，发生在调用 SDK 前；SDK 字体加载失败返回 null。
     */
    function loadFont(path: string, mode?: string): string | null;
    function emitEventToEffect(eventType: number, payload: string): void;

    /**
     * @internal 官方 ui.ranking 实现使用的排行榜桥接数据类型，不开放用户脚本直接调用桥接。
     * getGameRankingList、submitGameRankingScore、getUserInfo、getPersonalInfo、getPoiInfo
     * 仅供官方实现使用，不属于用户脚本的 tt API。
     * 排行榜改用 ui.ranking(options)，终局通过 ranking.showResult(score) 展示并提交成绩。
     * 详见 engine/HUD与文字.md 的“好友排行榜与结算面板”，接口见 three-ui.d.ts。
     * @example
     * const ranking = ui.ranking({ listType: 'friend' });
     * ranking.showResult(score);
     */
    type GameRankingListType =
        | 'nation'
        | 'friend'
        | 'province'
        | 'city'
        | 'district'
        | 'school'
        | 'groupChat';

    /** @internal 官方 ui.ranking 使用的排行榜桥接数据类型。 */
    interface GameRankingItem {
        rank: number;
        uid: string | number;
        name: string;
        avatar?: string;
        avatarImage?: HTMLImageElement;
        score: number;
        isSelf: boolean;
    }

    /** @internal 官方 ui.ranking 使用的排行榜桥接数据类型。 */
    interface GameRankingGroupHistory {
        lastScore: number;
        lastLoc: string;
        lastLocScore: number;
        locScore: number;
    }

    /** @internal 官方 ui.ranking 使用的排行榜桥接数据类型。 */
    interface GameRankingListData {
        rankingList: GameRankingItem[];
        self?: GameRankingItem;
        selfRank?: number;
        locTag?: string;
        locScore?: number;
        groupHistory?: GameRankingGroupHistory;
    }

    /** @internal 官方 ui.ranking 使用的排行榜桥接错误类型。 */
    interface GameRankingError {
        errorCode: number;
        errorMsg: string;
    }

    /** @internal 官方 ui.ranking 使用的排行榜桥接请求类型。 */
    interface GetGameRankingListOptions {
        listType?: GameRankingListType;
        listCategory?: 'personal' | 'group' | 'groupChat';
        sortType?: 0 | 1;
        topNumber?: number;
        locTag?: string;
        conversationId?: string;
        timeoutMs?: number;
        success?: (data: GameRankingListData) => void;
        fail?: (error: GameRankingError) => void;
        complete?: (res: Record<string, never>) => void;
    }

    /** @internal 官方 ui.ranking 使用的排行榜桥接请求类型。 */
    interface SubmitGameRankingScoreOptions {
        score: number;
        sortType?: 0 | 1;
        listType?: GameRankingListType;
        listCategory?: 'personal' | 'group' | 'groupChat';
        locTag?: string;
        conversationId?: string;
        success?: (res: Record<string, never>) => void;
        fail?: (error: GameRankingError) => void;
        complete?: (res: Record<string, never>) => void;
    }

    /**
     * 用户脚本通过 src 指定音频资源。
     * srcObject 虽保留在官方 Core 的音频实现中，但在用户脚本的安全代理上被屏蔽，因此不在此声明。
     */
    interface InnerAudioContext {
        src: string;
        loop: boolean;
        obeyMuteSwitch: boolean;
        volume: number;
        autoplay?: boolean;
        startTime?: number;
        currentTime?: number;
        duration?: number;
        buffered?: number;
        paused?: boolean;
        play(): void;
        pause(): void;
        stop(): void;
        destroy(): void;
        seek(position: number): void;
        onCanplay(callback: () => void): void;
        offCanplay(callback?: () => void): void;
        onPlay(callback: () => void): void;
        offPlay(callback?: () => void): void;
        onPause(callback: () => void): void;
        offPause(callback?: () => void): void;
        onStop(callback: () => void): void;
        offStop(callback?: () => void): void;
        onEnded(callback: () => void): void;
        offEnded(callback?: () => void): void;
        onError(callback: (error?: unknown) => void): void;
        offError(callback?: (error?: unknown) => void): void;
        onSeeked(callback: () => void): void;
        offSeeked(callback?: () => void): void;
        onWaiting(callback: () => void): void;
        offWaiting(callback?: () => void): void;
        onSeeking(callback: () => void): void;
        offSeeking(callback?: () => void): void;
        onTimeUpdate(callback: (currentTime?: number) => void): void;
        offTimeUpdate(callback?: (currentTime?: number) => void): void;
    }

    function createInnerAudioContext(): InnerAudioContext;

    /** Enumeration mapping for algorithm texture type values. */
    enum AlgoTextureType {
        Camera = "camera",
        HandSeg = "handSeg",
        SkinSeg = "skinSeg",
        Portrait = "portrait"
    }

    /** A video-like element backed by an algorithm texture stream. */
    interface AlgoTextureSource {
        width?: number;
        height?: number;
        videoWidth?: number;
        videoHeight?: number;
        readonly HAVE_CURRENT_DATA: number;
        readonly HAVE_ENOUGH_DATA: number;
        readonly readyState: number;
        readonly paused: boolean;
        currentTime: number;
        play(): Promise<void> | void;
        pause(): void;
        load(): void;
        addEventListener(type: string, listener: (...args: unknown[]) => void): void;
        removeEventListener(type: string, listener: (...args: unknown[]) => void): void;
        [key: string]: unknown;
    }

    /**
     * Creates a video-like algorithm texture source. For the live camera picture use 'aeOutput':
     * the host picture before the game layer, needing no algorithm capability. Camera has no
     * producer in the desktop preview and stays black. Portrait is the matted person and needs
     * portrait_segmentation_texture.
     */
    function createAlgoTexture(type: AlgoTextureType | (string & {})): AlgoTextureSource;

    /** Index constants for the action array returned by tt.getFaceBaseInfo(). */
    enum FaceAction {
        BROW_JUMP = 0,
        EYE_BLINK = 1,
        EYE_BLINK_LEFT = 2,
        EYE_BLINK_RIGHT = 3,
        HEAD_PITCH = 4,
        HEAD_YAW = 5,
        MOUTH_AH = 6,
        MOUTH_POUT = 7,
        SIDE_NOD = 8
    }

    /** Enumeration for facial expression values returned by tt.getFaceBaseInfo().expression. */
    enum FaceExpression {
        UNKNOWN = -1,
        ANGRY = 0,
        DISGUST = 1,
        FEAR = 2,
        HAPPY = 3,
        SAD = 4,
        SURPRISE = 5,
        NEUTRAL = 6
    }

    /** Enumeration for gender values returned by tt.getFaceBaseInfo().gender. */
    enum FaceGender {
        UNKNOWN = -1,
        MALE = 1,
        FEMALE = 2
    }

    /** Detailed basic information for a specific face. Coordinate x, y are normalized [0.0, 1.0], where y=0 means bottom and 1 means top. */
    interface FaceBaseInfo {
        /** Bounding box of the face. */
        rect: Rect;
        /** Face detection confidence score (0.0 - 1.0). */
        score: number;
        /** Array containing 106 facial keypoints. (e.g. 16=chin, 43=nose bridge, 46=nose tip, 98=mouth center). */
        points_array: Point[];
        /** Visibility confidence for each point in points_array. */
        visibility_array: number[];
        /** Array of facial action detection values (1 if active, 0 if inactive). Indexed by tt.FaceAction. */
        action: number[];
        /** Detected facial expression (the dominant one). */
        expression: FaceExpression;
        /** Probability scores for each of the 7 facial expressions. */
        expression_scores: number[];
        /** Estimated age of the detected face. */
        age: number;
        /** Probability that the detected face is male (0.0 - 1.0). */
        boy_prob: number;
        /** Detected gender. */
        gender: FaceGender;
        /** Head yaw angle in radians. Negative means turning right, positive means turning left. */
        yaw: number;
        /** Head pitch angle in radians. Negative means tilting down, positive means tilting up. */
        pitch: number;
        /** Head roll angle in radians. Negative means tilting right, positive means tilting left. */
        roll: number;
        /** Unique tracking ID for the face. */
        ID: number;
        /** Number of consecutive tracked frames. */
        tracking_cnt: number;
    }

    /** Gets the number of faces detected in the current frame. */
    function getFaceCount(): number;
    
    /** Retrieves detailed basic information for a specific face by index. */
    function getFaceBaseInfo(index: number): FaceBaseInfo;

    /** Enumeration mapping for hand gesture IDs returned by tt.getHandInfo().action. */
    enum HandAction {
        HEART_A = 0,
        HEART_B = 1,
        HEART_C = 2,
        HEART_D = 3,
        OK = 4,
        HAND_OPEN = 5,
        THUMB_UP = 6,
        THUMB_DOWN = 7,
        ROCK = 8,
        NAMASTE = 9,
        PLAM_UP = 10,
        FIST = 11,
        INDEX_FINGER_UP = 12,
        DOUBLE_FINGER_UP = 13,
        VICTORY = 14,
        BIG_V = 15,
        PHONECALL = 16,
        BEG = 17,
        THANKS = 18,
        UNKNOWN = 19,
        CABBAGE = 20,
        THREE = 21,
        FOUR = 22,
        PISTOL = 23,
        ROCK2 = 24,
        SWEAR = 25,
        HOLDFACE = 26,
        SALUTE = 27,
        SPREAD = 28,
        PRAY = 29,
        QIGONG = 30,
        SLIDE = 31,
        PALM_DOWN = 32,
        PISTOL2 = 33,
        NARUTO1 = 34,
        NARUTO2 = 35,
        NARUTO3 = 36,
        NARUTO4 = 37,
        NARUTO5 = 38,
        NARUTO7 = 39,
        NARUTO8 = 40,
        NARUTO9 = 41,
        NARUTO10 = 42,
        NARUTO11 = 43,
        NARUTO12 = 44,
        SPIDERMAN = 45,
        AVENGERS = 46,
        MAX_COUNT = 47,
        UNDETECT = 99
    }

    /** Detailed information for a specific hand. Coordinate x, y are normalized [0.0, 1.0]. */
    interface HandInfo {
        /** Unique tracking ID for the hand. */
        ID: number;
        /** Bounding box of the hand using normalized coordinates. */
        rect: Rect;
        /** The detected hand gesture ID. See the tt.HandAction enum. */
        action: HandAction;
        /** Confidence score of the hand detection (0.0 - 1.0). */
        score: number;
        /** Hand rotation angle in degrees. */
        rot_angle: number;
        /** Array of 22 keypoints representing hand joints. */
        key_points_xy: Point[];
        /** Probability that this hand is a left hand (0.0 - 1.0). > 0.5 is left. */
        left_prob: number;
    }

    /** Gets the number of hands currently detected in the frame. */
    function getHandCount(): number;
    
    /** Retrieves detailed information for a specific hand by index. */
    function getHandInfo(index: number): HandInfo;

    /** 当前 SDK 导出的身体关键点索引，用于 tt.getBodyInfo() 返回的数组；数值不连续。 */
    enum BodyPart {
        Neck = 1,
        RightShoulder = 2,
        RightElbow = 3,
        RightWrist = 4,
        LeftShoulder = 5,
        LeftElbow = 6,
        LeftWrist = 7,
        RightHip = 8,
        RightKnee = 9,
        RightAnkle = 10,
        LeftHip = 11,
        LeftKnee = 12,
        LeftAnkle = 13,
        RightEar = 16,
        LeftEar = 17
    }

    /** Detailed information for a specific body. Coordinate x, y are normalized [0.0, 1.0]. */
    interface BodyInfo {
        /** Unique tracking ID for the body. */
        ID: number;
        /** Image orientation value for the detected body. */
        image_orientation: number;
        /** Array of detection flags for each body keypoint, indexed by tt.BodyPart. Non-zero means detected. */
        key_points_detected: number[];
        /** Array of confidence scores for each body keypoint, indexed by tt.BodyPart. */
        key_points_score: number[];
        /** Array of normalized 2D positions for each body keypoint, indexed by tt.BodyPart. */
        key_points_xy: Point[];
        /** Body orientation value. */
        orientation: number;
        /** Bounding box of the body using normalized coordinates. */
        rect: Rect;
    }

    /** Gets the number of bodies (people) detected in the current frame. */
    function getBodyCount(): number;
    
    /** Retrieves detailed information for a specific body by index. */
    function getBodyInfo(index: number): BodyInfo;

    /** Sound event categories used by `soundEvents(type)`. */
    enum AudioSoundEventType {
        SPEECH = "Speech",
        SINGING = "Singing",
        WHISPERING = "Whispering",
        LAUGHTER = "Laughter",
        CRYING_AND_SOBBING = "CryingAndSobbing",
        YELL = "Yell",
        WHISTLING = "Whistling",
        BREATHING = "Breathing",
        SNORING = "Snoring",
        COUGH = "Cough",
        SNEEZE = "Sneeze",
        HICCUP = "Hiccup",
        FART = "Fart",
        FINGER_SNAPPING = "FingerSnapping",
        CLAPPING = "Clapping",
        HEART_SOUNDS_AND_HEARTBEAT = "HeartSoundsAndHeartbeat",
        CHEERING = "Cheering",
        APPLAUSE = "Applause",
        DOG = "Dog",
        CAT = "Cat",
        MOO = "Moo",
        PIG = "Pig",
        SHEEP = "Sheep",
        CROWING_AND_COCK_A_DOODLE_DOO = "CrowingAndCockADoodleDoo",
        DUCK = "Duck",
        CHIRP_AND_TWEET = "ChirpAndTweet",
        CROW = "Crow",
        FLY_AND_HOUSEFLY = "FlyAndHousefly",
        FROG = "Frog",
        SNAKE = "Snake",
        MUSIC_BGM = "MusicBGM",
        EMERGENCY_VEHICLE = "EmergencyVehicle",
        DOORBELL = "Doorbell",
        KNOCK = "Knock",
        TYPING = "Typing",
        ALARM = "Alarm",
        TELEPHONE_BELL_RINGING = "TelephoneBellRinging",
        ALARM_CLOCK = "AlarmClock",
        GUNSHOT_AND_GUNFIRE = "GunshotAndGunfire",
        WHITE_NOISE = "WhiteNoise"
    }

    /** Object containing microphone audio information. */
    interface MicAudioInfo {
        /** Detected microphone loudness in the raw 0-10 range. Default -1. */
        volume: number;
        /** Detected pitch or fundamental frequency in Hz (typically 40-650). Default -1. */
        pitch: number;
        /** Recognized Chinese or English keyword strings for the current audio window. */
        keywords: string[];
        /** Returns the similarity score (0.0 - 1.0) for the given AudioSoundEventType string value. */
        soundEvents(type: AudioSoundEventType | string): number;
    }

    /** Gets microphone audio analysis for the current frame. */
    function getMicAudioInfo(): MicAudioInfo;
}
