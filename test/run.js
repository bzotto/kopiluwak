//
// test/run.js
//
// Headless Node.js harness for kopiluwak. Loads the VM sources into a shared context with
// just enough browser shims to boot, then loads and executes a compiled Java program.
//
// Usage: node run.js <classdir-or-classfile>
//   Loads every .class file in the directory, then executes the (single) main method found.
//   The Java program's stdout goes to stdout; VM logs go to stderr.
//

const fs = require('fs');
const path = require('path');
const vm = require('vm');

const REPO = process.env.KOPILUWAK_DIR || path.join(__dirname, '..');

const sandbox = {
	console,
	performance: { now: () => Date.now() },
	navigator: { language: 'en-US', platform: 'node', appName: 'node', userAgent: 'node' },
	atob: (b64) => Buffer.from(b64, 'base64').toString('binary'),
	alert: (msg) => { throw new Error('ALERT: ' + msg); },
};
const ctx = vm.createContext(sandbox);

const FILES = ['utf.js', 'stdio.js', 'logdbg.js', 'constants.js', 'float.js', 'long.js',
	'types.js', 'objects.js', 'jdk.js', 'classloader.js', 'jvm.js', 'native.js', 'exec.js'];

for (const f of FILES) {
	vm.runInContext(fs.readFileSync(path.join(REPO, f), 'utf8'), ctx, { filename: f });
}

// Route VM logs to stderr, JVM stdout to our stdout. The VM's stdout strings carry one
// character per byte (the JVM side already encoded to UTF-8), so write them as binary.
sandbox.__stdout = (s) => process.stdout.write(Buffer.from(s, 'binary'));
sandbox.__log = (s) => process.stderr.write(s + '\n');

const t0 = Date.now();
vm.runInContext(`KLJVMStartup({ out: __stdout }, __log);`, ctx, { filename: 'boot' });
process.stderr.write(`[harness] JDK boot took ${Date.now() - t0}ms\n`);

// Collect class files.
const target = process.argv[2];
if (!target) {
	process.stderr.write('usage: node run.js <classdir-or-classfile>\n');
	process.exit(2);
}
let classFiles = [];
if (fs.statSync(target).isDirectory()) {
	classFiles = fs.readdirSync(target).filter(f => f.endsWith('.class')).map(f => path.join(target, f));
} else {
	classFiles = [target];
}

sandbox.__classes = classFiles.map(f => Array.from(fs.readFileSync(f)));

// Load all classes (retry loop to satisfy superclass ordering), find main, run.
const runner = `
(function() {
	let pending = __classes.slice();
	let loadedAny = true;
	while (pending.length > 0 && loadedAny) {
		loadedAny = false;
		let still = [];
		for (let bytes of pending) {
			let clresult = new KLClassLoader().loadFromData(bytes);
			if (clresult.error) { throw new Error("class load failed: " + clresult.error); }
			let lc = clresult.loadedClass;
			// Defer if the superclass is a user class that has not been loaded yet.
			let klclass = KLClassFromLoadedClass(lc);
			if (!klclass.superclass && lc.superclassName) { still.push(bytes); continue; }
			AddClass(klclass);
			loadedAny = true;
		}
		pending = still;
	}
	if (pending.length > 0) { throw new Error("could not order-load all classes"); }

	let mainMethod = FindMainMethod();
	if (!mainMethod) { throw new Error("no main method found"); }
	let thread = new KLThreadContext(mainMethod);
	KLJVMMainThread = thread;
	thread.exec();
	if (thread.state == KLTHREAD_STATE_WAITING) {
		__log("[harness] thread is WAITING on I/O (stdin not supported by this harness)");
	}
})();
`;
const t1 = Date.now();
vm.runInContext(runner, ctx, { filename: 'runner' });
process.stderr.write(`[harness] program run took ${Date.now() - t1}ms\n`);
