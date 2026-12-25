import React from 'react';
import NumberFlow, { type NumberFlowProps } from '@number-flow/react';

export interface AnimatedNumberProps extends Omit<NumberFlowProps, 'value'> {
  value: number;
  className?: string;
}

/**
 * Odometer-style animated number built on @number-flow/react.
 * Wraps digits in <bdi dir="ltr"> with tabular-nums so Arabic RTL layouts
 * stay crisp and never cause Cumulative Layout Shift (CLS).
 * Automatically honors `prefers-reduced-motion`.
 */
export const AnimatedNumber: React.FC<AnimatedNumberProps> = ({
  value,
  className = '',
  locales = 'en-US',
  ...rest
}) => {
  const safeValue = Number.isFinite(value) ? value : 0;
  return (
    <bdi dir="ltr" className={`inline-block tabular-nums ${className}`}>
      <NumberFlow value={safeValue} locales={locales} {...rest} />
    </bdi>
  );
};
