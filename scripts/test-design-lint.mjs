import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
import { ESLint } from 'eslint';

const cwd = fileURLToPath(new URL('../', import.meta.url));
const eslint = new ESLint({ cwd });
const uiPath = 'src/components/DesignLintFixture.tsx';
const gamePath = 'src/components/MossbellFarmGame.tsx';
const button = (classes) => `import { Button } from './ui/button';
export const Example = () => <Button className="${classes}">Save</Button>;`;

async function check(name, code, expectedRules, filePath = uiPath) {
  const [result] = await eslint.lintText(code, { filePath });
  assert.equal(result.fatalErrorCount, 0, `${name}: parser/configuration failure`);
  assert.deepEqual(
    result.messages.map(({ ruleId, severity }) => [ruleId, severity]).sort(),
    expectedRules.map((rule) => [`shadcn/${rule}`, 2]).sort(),
    `${name}: ${result.messages.map(({ message }) => message).join('\n')}`,
  );
  console.log(`PASS ${name}`);
}

await check('raw palette colors fail', '<div className="bg-red-500" />', ['no-raw-colors']);
await check('arbitrary hardcoded colors fail', '<div className="bg-[#ff0000]" />', ['no-arbitrary-values']);
await check('arbitrary spacing fails', '<div className="p-[13px]" />', ['no-arbitrary-values']);
await check('Button consumers cannot restyle padding', button('p-4'), ['no-restyle']);
await check('Button consumers cannot restyle shape', button('rounded-full'), ['no-restyle']);
await check('Button layout remains allowed', button('mt-4 w-full'), []);
await check('inline colors fail', '<div style={{ color: "red" }} />', ['no-inline-styles']);
await check('ordinary UI has no geometry exception', '<div style={{ left: 10 }} />', ['no-inline-styles']);
await check('game geometry remains allowed', '<div style={{ left: x, top: y, width, height, transform, zIndex }} />', [], gamePath);
await check('game raw colors still fail', '<div className="bg-red-500" />', ['no-raw-colors'], gamePath);
await check('game arbitrary spacing still fails', '<div className="p-[13px]" />', ['no-arbitrary-values'], gamePath);
await check('game inline colors still fail', '<div style={{ backgroundColor: "red" }} />', ['no-inline-styles'], gamePath);
await check('game Button consumer rules still apply', button('p-4'), ['no-restyle'], gamePath);
await check('minimap grid coordinates remain allowed', '<i style={{ gridColumn: x + 1, gridRow: y + 1 }} />', [], gamePath);
await check('game padding is not geometry', '<div style={{ padding: 13 }} />', ['no-inline-styles'], gamePath);
await check('unreadable camera objects require review', 'const camera = getCameraStyle(); <div style={camera} />', ['no-inline-styles'], gamePath);
await check('dynamic Button classes fail', "import { Button } from './ui/button'; <Button className={getClasses()} />", ['require-static-classes']);
await check('aliased Button imports retain the contract', "import { Button as Action } from '../ui/button'; <Action className='p-4' />", ['no-restyle'], 'src/components/game/DesignLintFixture.tsx');
await check('primitives still reject raw colors', '<button className="bg-red-500" />', ['no-raw-colors'], 'src/components/ui/button.tsx');
await check('primitives still reject arbitrary spacing', '<button className="p-[13px]" />', ['no-arbitrary-values'], 'src/components/ui/button.tsx');
await check('literal SVG icon colors fail', '<svg><path fill="#ff0000" /></svg>', ['no-raw-colors']);
await check('dynamic sprite palette remains valid', '<svg><rect fill={`#${color.toString(16)}`} /></svg>', [], 'src/components/game/CodeBarnSprite.tsx');
await check('CSS variable geometry remains valid', '<div className="left-(--world-x)" style={{ "--world-x": `${x}px` }} />', [], gamePath);
await check('CSS custom properties cannot hide literal colors', '<div style={{ "--accent": "#ff0000" }} />', ['no-inline-styles'], gamePath);

const themeColors = [
  'background', 'foreground', 'card', 'card-foreground', 'primary',
  'primary-foreground', 'secondary', 'secondary-foreground', 'muted',
  'muted-foreground', 'border', 'input', 'ring', 'destructive',
];
await check('declared semantic theme aliases are discovered', `<div className="${themeColors.map((color) => `bg-${color}`).join(' ')}" />`, []);
await check('undeclared semantic colors fail', '<div className="bg-design-lint-missing-token" />', ['no-raw-colors']);
await check('semantic colors do not bypass Button ownership', button('bg-primary'), ['no-restyle']);
await check('parent-relative Button layout and variants pass', "import { Button } from '../ui/button'; <Button variant='ghost' size='icon' className='mt-4 w-full' />", [], 'src/components/game/DesignLintFixture.tsx');
await check('custom CSS hooks do not bypass Button ownership', button('design-lint-appearance-hook'), ['no-restyle']);
