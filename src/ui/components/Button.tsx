import { forwardRef, type ReactNode } from 'react';
import { motion, type HTMLMotionProps } from 'motion/react';
import { MICRO_SPRING, TAP, TAP_SMALL } from '../lib/motion';
import { Icon, type IconName } from './Icon';

type Variant = 'primary' | 'secondary' | 'ghost' | 'danger' | 'danger-solid';

interface ButtonProps extends Omit<HTMLMotionProps<'button'>, 'children'> {
  variant?: Variant;
  size?: 'md' | 'lg';
  icon?: IconName;
  block?: boolean;
  children?: ReactNode;
}

export const Button = forwardRef<HTMLButtonElement, ButtonProps>(function Button(
  { variant = 'secondary', size = 'md', icon, block, className = '', children, type = 'button', ...rest },
  ref,
) {
  return (
    <motion.button
      ref={ref}
      type={type}
      className={`btn btn--${variant} btn--${size}${block ? ' btn--block' : ''} ${className}`}
      whileTap={rest.disabled ? undefined : TAP}
      transition={MICRO_SPRING}
      {...rest}
    >
      {icon && <Icon name={icon} size={18} />}
      {children && <span>{children}</span>}
    </motion.button>
  );
});

interface IconButtonProps extends Omit<HTMLMotionProps<'button'>, 'children'> {
  icon: IconName;
  label: string;
  tone?: 'plain' | 'outline' | 'filled' | 'danger';
  size?: number;
}

/** A 48px hit target around a smaller visible circle. */
export const IconButton = forwardRef<HTMLButtonElement, IconButtonProps>(function IconButton(
  { icon, label, tone = 'plain', size = 20, className = '', type = 'button', ...rest },
  ref,
) {
  return (
    <motion.button
      ref={ref}
      type={type}
      aria-label={label}
      className={`icon-btn icon-btn--${tone} ${className}`}
      whileTap={rest.disabled ? undefined : TAP_SMALL}
      transition={MICRO_SPRING}
      {...rest}
    >
      <span className="icon-btn__face">
        <Icon name={icon} size={size} />
      </span>
    </motion.button>
  );
});
