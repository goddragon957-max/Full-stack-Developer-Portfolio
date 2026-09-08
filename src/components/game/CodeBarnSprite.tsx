import { memo } from 'react';
import { CODE_BARN_RECTS } from '../../game/codeBarn';

/** Same whole-pixel geometry as Phaser, retained in the DOM fallback. */
export const CodeBarnSprite = memo(function CodeBarnSprite() {
  return <svg className="sprite generated-sprite" viewBox="0 0 64 64" width="128" height="128"
    aria-hidden="true" shapeRendering="crispEdges" data-code-barn="v1">
    {CODE_BARN_RECTS.map(([x,y,width,height,color,opacity],index) =>
      <rect key={index} x={x} y={y} width={width} height={height}
        fill={`#${color.toString(16).padStart(6,'0')}`} opacity={opacity} />)}
  </svg>;
});
