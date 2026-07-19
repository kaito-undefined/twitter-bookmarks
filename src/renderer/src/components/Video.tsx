import { TWEETS } from '@renderer/assets/constants';
import  { useState, useEffect } from 'react';

interface VideoOnlyTweetProps {
  id: string;
}

export default function VideoOnlyTweet({ id }: VideoOnlyTweetProps) {
  const [videoUrl, setVideoUrl] = useState<string | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    async function getVideo() {
      try {
        setLoading(true);
        setError(null);

        const response = await window.api.fetchTweet(id);
        const videoObj = response.data?.data?.video;

        if (videoObj && videoObj.variants) {
        const mp4Variants = videoObj.variants.filter(
            (v: any) => v.type === 'video/mp4'
        );

        if (mp4Variants.length > 0) {
            const highestQualityVideo = mp4Variants[mp4Variants.length - 1];

            if (highestQualityVideo?.src) {
                setVideoUrl(highestQualityVideo.src);
            } else {
                setError('Video kaynağı (src) bulunamadı.');
            }
        } else {
            setError('MP4 formatında bir video varyasyonu saptanamadı.');
        }
        } else {
            setError('Bu tweette oynatılabilir bir video nesnesi bulunmuyor.');
        }
      } catch (err) {
        setError('Tweet verisi çekilemedi (Rate limit veya geçersiz ID).');
        console.error(err);
      } finally {
        setLoading(false);
      }
    }

    getVideo();
  }, [id]);

  if (loading) return <div>Video yükleniyor...</div>;
  if (error) return <div>Hata: {error}</div>;

  return (
    <div style={{ maxWidth: `${TWEETS.MAX_WIDTH}px`, margin: '20px auto', background: '#000', borderRadius: '12px', overflow: 'hidden' }}>
      {videoUrl && (
        <video 
          src={videoUrl} 
          controls 
          preload="metadata" 
          style={{ width: '100%', height: 'auto', display: 'block' }}
        />
      )}
    </div>
  );
};