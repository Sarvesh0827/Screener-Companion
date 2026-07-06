// Sparkline.tsx

interface SparklineProps {
  values: (number | null)[];
}

export function Sparkline({ values }: SparklineProps) {
  const validValues = values.filter((v): v is number => v !== null);
  if (validValues.length < 2) {
    return <span className="text-gray-500 text-xs">-</span>;
  }

  const min = Math.min(...validValues);
  const max = Math.max(...validValues);
  const range = max - min === 0 ? 1 : max - min;

  const width = 80;
  const height = 20;
  const padding = 2;

  const points = validValues.map((val, idx) => {
    const x = padding + (idx / (validValues.length - 1)) * (width - 2 * padding);
    // Invert Y because SVG coordinates start from top
    const y = padding + (1 - (val - min) / range) * (height - 2 * padding);
    return `${x},${y}`;
  }).join(' ');

  const isGreen = validValues[validValues.length - 1] >= validValues[0];

  return (
    <svg width={width} height={height} className="overflow-visible inline-block">
      <polyline
        fill="none"
        stroke={isGreen ? '#22c55e' : '#ef4444'}
        strokeWidth="1.5"
        points={points}
      />
      {/* Tiny circle at the end */}
      {points && (
        <circle
          cx={padding + (width - 2 * padding)}
          cy={padding + (1 - (validValues[validValues.length - 1] - min) / range) * (height - 2 * padding)}
          r="2.5"
          fill={isGreen ? '#22c55e' : '#ef4444'}
        />
      )}
    </svg>
  );
}
