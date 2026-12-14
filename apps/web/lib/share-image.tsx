import { ImageResponse } from 'next/og';

const size = { width: 1200, height: 630 };

export function siteShareImage() {
  return new ImageResponse(
    (
      <div
        style={{
          width: '100%',
          height: '100%',
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'space-between',
          padding: 72,
          background: 'linear-gradient(135deg, #e6f4f3 0%, #ffffff 55%, #e8effb 100%)',
          color: '#173042',
          fontFamily: 'Arial, sans-serif',
        }}
      >
        <div style={{ fontSize: 24, color: '#0c817a', fontWeight: 700 }}>
          PATIENT ACQUISITION DEMO
        </div>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
          <div style={{ fontSize: 58, fontWeight: 700, lineHeight: 1.1 }}>
            General health education
          </div>
          <div style={{ fontSize: 28, color: '#526575' }}>
            Fictional demo content. Not medical advice.
          </div>
        </div>
        <div style={{ fontSize: 20, color: '#526575' }}>Content · Consent · Transparency</div>
      </div>
    ),
    size,
  );
}

export function contentShareImage(title: string, category: string) {
  return new ImageResponse(
    (
      <div
        style={{
          width: '100%',
          height: '100%',
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'space-between',
          padding: 72,
          background: 'linear-gradient(135deg, #e6f4f3 0%, #ffffff 55%, #e8effb 100%)',
          color: '#173042',
          fontFamily: 'Arial, sans-serif',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: 16 }}>
          <div
            style={{
              display: 'flex',
              borderRadius: 999,
              background: '#0c817a',
              color: '#ffffff',
              padding: '10px 20px',
              fontSize: 20,
              fontWeight: 700,
            }}
          >
            {category}
          </div>
          <div style={{ fontSize: 20, color: '#526575' }}>PATIENT ACQUISITION DEMO</div>
        </div>
        <div style={{ fontSize: 54, fontWeight: 700, lineHeight: 1.12, maxWidth: 1000 }}>
          {title}
        </div>
        <div style={{ fontSize: 22, color: '#526575' }}>
          Fictional educational content · Not medical advice
        </div>
      </div>
    ),
    size,
  );
}
