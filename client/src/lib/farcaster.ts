import sdk from "@farcaster/frame-sdk";

export interface FarcasterContext {
  user: {
    fid: number;
    username?: string;
    displayName?: string;
    pfpUrl?: string;
  } | null;
  isSDKLoaded: boolean;
}

// Mock user for development/testing when SDK is not available
const MOCK_USER = {
  fid: 12345,
  username: "testuser",
  displayName: "Test User",
  pfpUrl: undefined,
};

export async function initFarcasterSDK(): Promise<FarcasterContext> {
  try {
    const context = await sdk.context;
    
    if (!context || !context.user) {
      console.warn("Farcaster SDK context not available, using mock user for development");
      return {
        user: MOCK_USER,
        isSDKLoaded: false,
      };
    }
    
    return {
      user: {
        fid: context.user.fid,
        username: context.user.username,
        displayName: context.user.displayName,
        pfpUrl: context.user.pfpUrl,
      },
      isSDKLoaded: true,
    };
  } catch (error) {
    console.warn("Failed to initialize Farcaster SDK, using mock user for development:", error);
    return {
      user: MOCK_USER,
      isSDKLoaded: false,
    };
  }
}

export function notifyReady() {
  try {
    sdk.actions.ready();
  } catch (error) {
    console.warn("Could not call ready action:", error);
  }
}

export function closeMiniApp() {
  try {
    sdk.actions.close();
  } catch (error) {
    console.warn("Could not close mini app:", error);
  }
}

export async function shareToFeed(text: string, embedUrl?: string) {
  try {
    // Use Farcaster Composer API to create a cast
    const castText = embedUrl ? `${text}\n\n${embedUrl}` : text;
    
    // Open URL with Farcaster intent to compose a cast
    const encodedText = encodeURIComponent(castText);
    const composeUrl = `https://warpcast.com/~/compose?text=${encodedText}`;
    
    // Try to use SDK's openUrl action if available
    if (sdk.actions.openUrl) {
      await sdk.actions.openUrl(composeUrl);
    } else {
      // Fallback: open in new window
      window.open(composeUrl, '_blank');
    }
    
    return true;
  } catch (error) {
    console.error("Failed to share to feed:", error);
    // Fallback: try window.open
    try {
      const castText = embedUrl ? `${text}\n\n${embedUrl}` : text;
      const encodedText = encodeURIComponent(castText);
      window.open(`https://warpcast.com/~/compose?text=${encodedText}`, '_blank');
      return true;
    } catch (fallbackError) {
      console.error("Fallback share also failed:", fallbackError);
      return false;
    }
  }
}
