// Video sizes a customer can choose when starting a video.
export const FORMATS = {
  '9:16': { width: 1080, height: 1920, label: 'Vertical', use: 'Reels, TikTok, Shorts, Stories',
    safe: 'keep text and key graphics between y 160 and y 1500 (the bottom 420 px is covered by the app buttons on Reels and TikTok), the focal element in y 500 to 1300, hero lines 120 to 160 px, lead-in lines 52 to 76 px' },
  '4:5': { width: 1080, height: 1350, label: 'Portrait', use: 'Instagram and Facebook feed',
    safe: 'keep everything at least 80 px from every edge, the focal element in the middle third, hero lines 100 to 130 px, lead-in lines 46 to 64 px' },
  '1:1': { width: 1080, height: 1080, label: 'Square', use: 'Feeds, LinkedIn, ads',
    safe: 'keep everything at least 80 px from every edge, the focal element in the middle, hero lines 90 to 120 px, lead-in lines 42 to 58 px; fewer elements per scene than vertical' },
  '16:9': { width: 1920, height: 1080, label: 'Landscape', use: 'YouTube, website, presentations',
    safe: 'keep everything at least 96 px from every edge; use the width: text can sit beside a graphic; hero lines 100 to 130 px, lead-in lines 44 to 60 px' },
};

export const DEFAULT_FORMAT = '9:16';

// Older videos stored the size as "1080x1920".
export function formatOf(value) {
  if (FORMATS[value]) return value;
  const hit = Object.entries(FORMATS).find(([, f]) => `${f.width}x${f.height}` === value);
  return hit ? hit[0] : DEFAULT_FORMAT;
}
