export interface ArgSpec {
    arg: string;
    alias?: string;
    type: string;
    option: string;
    desc: string;
}

export type ArgValues = Record<string, string | number | boolean>;

function pad(arg: string): string {
    return ' '.repeat(Math.max(19 - arg.length, 0));
}

export function getCommandLineHelp(command: string, requiredArgs: Array<ArgSpec>, optionalArgs: Array<ArgSpec>): string {
    const reqArgs = requiredArgs.map((arg) => ` <${arg.arg}>`).join('');
    let output = `Usage: ${command}${reqArgs} [options]\n`;
    for (const argument of requiredArgs) {
        output += `  <${argument.arg}>${pad(argument.arg)}${argument.desc}\n`;
    }
    output += '\nOptions:\n';
    for (const argument of optionalArgs) {
        output += `  --${argument.arg}${pad(argument.arg)}${argument.desc}\n`;
    }
    return output;
}

export function mapCommandLineArgs(requiredArgs: Array<ArgSpec>, optionalArgs: Array<ArgSpec>): ArgValues {
    const options: ArgValues = {};
    let a = 2;
    for (let r = 0; r < requiredArgs.length; r += 1) {
        if (a < process.argv.length && !process.argv[a].startsWith('-')) {
            options[requiredArgs[r].option] = process.argv[a];
            a += 1;
        } else {
            break;
        }
    }
    for (; a < process.argv.length; a += 1) {
        const current = process.argv[a];
        const spec = optionalArgs.find((optional) => optional.alias === current.slice(1) || optional.arg === current.slice(2));
        if (spec?.type === 'flag') {
            options[spec.option] = true;
        } else if (spec && ['file', 'string', 'number'].includes(spec.type) && a + 1 < process.argv.length) {
            a += 1;
            options[spec.option] = spec.type === 'number' ? Number(process.argv[a]) : process.argv[a];
        }
    }
    return options;
}
