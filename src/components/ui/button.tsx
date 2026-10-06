import * as React from 'react';
import { cva, type VariantProps } from 'class-variance-authority';
import { cn } from '../../lib/utils';

const buttonVariants = cva(
  'inline-flex shrink-0 items-center justify-center gap-2 whitespace-nowrap rounded-lg border text-sm font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:pointer-events-none disabled:opacity-50',
  {
    variants: {
      variant: {
        primary: 'border-transparent bg-primary text-primary-foreground hover:bg-primary/90',
        secondary: 'border-border bg-card text-card-foreground hover:bg-secondary',
        ghost: 'border-transparent bg-transparent text-muted-foreground hover:bg-secondary hover:text-foreground',
      },
      size: { sm: 'h-9 px-3 text-xs', md: 'h-11 px-4', lg: 'h-12 px-6 text-base', icon: 'size-11 p-0' },
      control: {
        menu: 'gear-button', bag: 'mobile-inventory-toggle',
        menuClose: 'settings-close', bagClose: 'mobile-inventory-close',
        menuTab: 'game-menu-tab', category: 'game-inventory-tab',
        tool: 'game-tool-button', objective: 'mobile-quest-guide game-objective-chip',
        direction: 'game-direction-button', interact: 'touch-action',
      },
      selected: { true: 'is-active', false: '' },
    },
    defaultVariants: { variant: 'primary', size: 'md' },
  },
);

type ButtonProps = React.ComponentProps<'button'> & VariantProps<typeof buttonVariants>;

export function Button({ className, variant, size, control, selected, type = 'button', ...props }: ButtonProps) {
  return (
    <button
      type={type}
      data-slot="button"
      className={cn(buttonVariants({ variant, size, control, selected }), className)}
      {...props}
    />
  );
}
