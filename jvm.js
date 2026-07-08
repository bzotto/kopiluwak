// 
// jvm.js 
//
// Kopiluwak. Copyright (c) 2020 Ben Zotto
// 
// Requires: constants, objects, types, classloader
//

// Resolved classes
let LoadedClasses = [];
let ClassesToJavaLangClass = {};
let PrimitivesToJavaLangClass = {};

// Debugger infrastructure
let JavaBreakpoints = [];  // { fileName: lineNumber} OR { methodName: fqmn }

function AddClass(klclass) {
	
	// Ensure not already loaded
	for (var i = 0; i < LoadedClasses.length; i++) {
		var loadedClass = LoadedClasses[i];
		if (loadedClass.name == klclass.name) {
			KLLogWarn("Class named " + klclass.name + " is already loaded");
			return;
		}
	}

	if (klclass.superclassName) {
		// Find the superclass to ensure that the chain above is already loaded.
		let superclass = ResolveClass(klclass.superclassName);
	
		if (!superclass) {
			KLLogWarn("Cannot load " + klclass.name + " before superclass " + klclass.superclassName);
			return;
		}
	
		klclass.superclass = superclass;
	}
	LoadedClasses.push(klclass);	
	KLLogInfo("Loaded class " + klclass.name);
}

function LoadClassFromJDK(className) {
	if (KLJDKClasses) {
		let classFileBase64 = KLJDKClasses[className];
		if (classFileBase64) {
			let binaryStr = atob(classFileBase64);
			let len = binaryStr.length;
			let bytes = [];
		    for (let i = 0; i < len; i++)        {
		        bytes[i] = binaryStr.charCodeAt(i);
		    }
			let classLoader = new KLClassLoader();
			let clresult = classLoader.loadFromData(bytes);
			if (clresult.error) {
				KLLogWarn("Failed to load JDK class " + className + ": " + clresult.error);
				return null;
			}
			let loadedClass = clresult.loadedClass;
			return KLClassFromLoadedClass(loadedClass);
		}
	}
	return null;
}

function CreateArrayClassFromName(className) {
	if (className[0] != "[") {
		debugger;
	}
	// Create a synthetic "loaded class" for this array class. 
	let syntheticLoadedClass = new KLLoadedClass(className, 
		"java.lang.Object", 
		(ACC_PUBLIC | ACC_FINAL), 
		[],
		["java.lang.Cloneable", "java.io.Serializable"],
		[], []);
	// Create a class object for it.
	let superclass = ResolveClass("java.lang.Object");
	let klclass = new KLClass(syntheticLoadedClass, superclass);
	return klclass;		
}

function CreateArrayClassWithAttributes(componentClass, dimensions) {
	let descStr = "";
	for (let i = 0; i < dimensions; i++) {
		descStr += "[";
	}
	descStr += ("L" + componentClass.name + ";");
	return CreateArrayClassFromName(descStr);
}
	
function ResolveClass(className) {
	if (!className) {
		return null;
	}
	
	// This routine can accept class and interface names in descriptor format for parallelism with 
	// acceptance of array descriptors. If that's what we've been given, extract the class or
	// interface name.
	let classDesc = className.match(/^L(.+);$/)
	if (classDesc && classDesc.length == 2) {
		className = classDesc[1];
	}
	
	for (var i = 0; i < LoadedClasses.length; i++) {
		var loadedClass = LoadedClasses[i];
		if (loadedClass.name == className) {
			return loadedClass;
		}
	}
	
	// Is this an array class? These are special KLClass instances that represent array types. 
	// Their names are array type descriptors.
	if (/^\[+(B|Z|I|D|F|C|J|S|L.+;)$/.test(className)) {
		let arrayClass = CreateArrayClassFromName(className);
		AddClass(arrayClass);
		return arrayClass;
	}
	
	// Class was not present. Look in the JDK library.
	let jdkClass = LoadClassFromJDK(className);
	if (jdkClass) {
		AddClass(jdkClass);
		return jdkClass;
	}
		
	KLLogWarn("Failed to resolve class " + className);
	return null;
}

function JavaLangStringObjForJSString(jsStr) {
	// Strings whose characters all fit in one byte must use the compact LATIN1 representation,
	// as they would in a real (CompactStrings) JVM. The JDK's String code relies on this
	// invariant: equals and indexOf compare coders before content, so a UTF16-coded string
	// never matches a LATIN1 one even when the characters are identical.
	let isLatin1 = true;
	for (let i = 0; i < jsStr.length; i++) {
		if (jsStr.charCodeAt(i) > 0xFF) {
			isLatin1 = false;
			break;
		}
	}
	let bytes;
	if (isLatin1) {
		bytes = [];
		for (let i = 0; i < jsStr.length; i++) {
			bytes.push(jsStr.charCodeAt(i));
		}
	} else {
		bytes = KLUTF16ArrayFromString(jsStr);
	}
	let ints = [];
    for (let i = 0; i < bytes.length; i++) {
		let intobj = new JByte(bytes[i]);
        ints.push(intobj);
    }
	let arrayClass = ResolveClass("[B");
	let byteArray = new JArray(arrayClass, ints.length);
	byteArray.elements = ints;
	let stringClass = ResolveClass("java.lang.String");
	stringObj = stringClass.createInstance();
	stringObj.fieldValsByClass["java.lang.String"]["value"] = byteArray;
	stringObj.fieldValsByClass["java.lang.String"]["coder"] = new JInt(isLatin1 ? 0 : 1);  // 0 = LATIN1, 1 = UTF16
	stringObj.state = JOBJ_STATE_INITIALIZED;
	return stringObj;
}

function JSStringFromJavaLangStringObj(jobj) {
	if (!jobj || !jobj.class) { debugger; }
	
	if (jobj.class.name != "java.lang.String") {
		debugger;
	}
	let coder = jobj.fieldValsByClass["java.lang.String"]["coder"];
	let arrayref = jobj.fieldValsByClass["java.lang.String"]["value"];
	let jsstring = "";
	if (coder.val == 0) {
		// LATIN1 decoding is trivial. 
		for (let i = 0; i < arrayref.elements.length; i++) {
			jsstring += String.fromCharCode(arrayref.elements[i].val);
		}		
	} else if (coder.val == 1) {
		// UTF16 decoding
		let bytes = [];
		for (let i = 0; i < arrayref.elements.length; i++) {
			bytes.push(arrayref.elements[i].val)
		}		
		jsstring = KLStringFromUTF16Array(bytes);
		if (!jsstring) {
			KLLogWarn("Unable to decode UTF16 byte array to string");
		}
	}
	return jsstring;
}

function JSStringFromByteArrayDEBUG(jarray) {
	if (!jarray.isa.isArray() || !jarray.isa.arrayComponentType().isByte()) {
		debugger;
		return "";
	}
	let jsstring = "";
	for (let i = 0; i < jarray.elements.length; i++) {
		jsstring += String.fromCharCode(jarray.elements[i].val);
	}
	return jsstring;
}

function JavaLangClassObjForClass(klclass) {
	if (!klclass) { debugger; }
	
	let jclass = ClassesToJavaLangClass[klclass.name];
	if (!jclass) {
		let classClass = ResolveClass("java.lang.Class");
		if (!classClass) {
			
			// throw??
		}
		jclass = classClass.createInstance();
		// Set the referenced class name. [!] This is supposed to be set by native method initClassName.
		jclass.fieldValsByClass["java.lang.Class"]["name"] = JavaLangStringObjForJSString(klclass.name);
		jclass.meta["classClass"] = klclass;
		ClassesToJavaLangClass[klclass.name] = jclass;
	}
	return jclass;
}

function JavaLangClassObjForPrimitive(primitiveStr) {
	let jclass = PrimitivesToJavaLangClass[primitiveStr];
	if (!jclass) {
		let classClass = ResolveClass("java.lang.Class");
		if (!classClass) {
			
			// throw??
		}
		jclass = classClass.createInstance();
		// Set the referenced class name. [!] This is supposed to be set by native method initClassName.
		jclass.fieldValsByClass["java.lang.Class"]["name"] = JavaLangStringObjForJSString(primitiveStr);
		jclass.meta["primitiveName"] = primitiveStr;
		PrimitivesToJavaLangClass[primitiveStr] = jclass;
	}
	return jclass;
}

// Returns the java.lang.Class object which reflects the given JType, whether it names a
// primitive, an array, or an ordinary class or interface.
function JavaLangClassObjForJType(jtype) {
	if (jtype.isPrimitiveType()) {
		let primitiveName;
		if (jtype.isByte()) { primitiveName = "byte"; }
		else if (jtype.isShort()) { primitiveName = "short"; }
		else if (jtype.isInt()) { primitiveName = "int"; }
		else if (jtype.isLong()) { primitiveName = "long"; }
		else if (jtype.isChar()) { primitiveName = "char"; }
		else if (jtype.isFloat()) { primitiveName = "float"; }
		else if (jtype.isDouble()) { primitiveName = "double"; }
		else if (jtype.isBoolean()) { primitiveName = "boolean"; }
		else { debugger; }
		return JavaLangClassObjForPrimitive(primitiveName);
	}
	if (jtype.isArray()) {
		return JavaLangClassObjForClass(ResolveClass(jtype.descriptorString()));
	}
	return JavaLangClassObjForClass(ResolveClass(jtype.className()));
}

function IsClassASubclassOf(className1, className2) {
	let targetClass = ResolveClass(className1);
	if (!targetClass) {
		//??
		return false;
	}
	
	let superclass = targetClass.superclass;
	while (superclass) {
		if (superclass.name == className2) {
			return true;
		}
		superclass = superclass.superclass;
	}
	
	return false;
}

function DoesClassImplementInterface(className, interfaceName) {
	let startClass = ResolveClass(className);
	if (!startClass) {
		debugger;
	}
	return startClass.implementsInterface(interfaceName);
}

function MatchMethodAmongSuperinterfaces(methodName, methodDescriptor, interfaceName) {
	let methods = [];
	let startInterface = ResolveClass(interfaceName);
	if (!startInterface.isInterface()) { debugger; }
	let method = startInterface.vtableEntry(methodName, methodDescriptor);
	// Does this interface have a matching method?
	// NB: The check for non-abstract is not really given in S5.4.3.3 where maximal specificity is defined, but it IS 
	// expected when doing method search in invokespecial and invokevirtual, the only contexts where we use this logic.
	if (method && 
		!AccessFlagIsSet(method.access, ACC_PRIVATE) && 
		!AccessFlagIsSet(method.access, ACC_STATIC), 
		!AccessFlagIsSet(method.access, ACC_ABSTRACT)) { // see comment above re ABSTRACT
		methods.push(method);
	}
	// Accumulate any matches in further superinterfaces. 
	for (let superinterfaceName in startInterface.interfaces) {
		methods = methods.concat(FindMethodInInterface(methodName, methodDescriptor, superinterfaceName));
	}
	return methods;
}

function FindSoleMaximallySpecifiedSuperinterfaceMethod(klclass, methodName, methodDescriptor) {
	// Recursively look through all superinterfaces and their superinterfaces to find matching methods. We
	// want to find all hits so we can determine whether there's only one.
	let methods = [];
	for (let superinterfaceName in klclass.interfaces) {
		methods = methods.concat(MatchMethodAmongSuperinterfaces(methodName, methodDescriptor, superinterfaceName));
	}
	
	if (methods.length == 1) {
		return methods[0];
	}
	
	return null;
}

// S2.9
function IsMethodSignaturePolymorphic(method) {
	if (method.class.name == "java.lang.invoke.MethodHandle" &&
		method.descriptor.argumentCount() == 1 &&
		method.descriptor.argumentTypeAtIndex(0).isIdenticalTo(new JType("[Ljava.lang.Object;")) &&
		!method.descriptor.returnsVoid() && method.descriptor.returnType().isIdenticalTo(new JType("Ljava.lang.Object;")) &&
		AccessFlagIsSet(method.access, ACC_VARARGS) && AccessFlagIsSet(method.access, ACC_NATIVE)) {
		return true;
	}
	return false;
}

// XXX Now that the invoke* ops are following the book more precisely, this needs to be revisited, ie, what should this
function ResolveMethodReference(methodRef) {
	// Note that we don't resolve the method's own class, because we might be dealing with a subclass that the
	// originating methodRef doesn't know about. The vtable on subclasses should already be setup to match
	// inherited methods.
	let klclass = ResolveClass(methodRef.className);
	let methodIdentifier = methodRef.methodName + "#" + methodRef.descriptor;
	var method = klclass.vtable[methodIdentifier];
	
	if (!method) {
		KLLogWarn("Failed to resolve method " + methodRef.methodName + " in " + methodRef.className + " with descriptor " + methodRef.descriptor);
		return null;
	} 
	
	return method;
}

function FullyQualifiedMethodName(method) {
	return method.class.name + "." + method.name;
}

function FindMainMethod() {
	let methodIdentifier = "main#([Ljava.lang.String;)V";
	let method = null;
	
	for (var i = 0; i < LoadedClasses.length; i++) {
		var klclass = LoadedClasses[i];
		method = klclass.vtable[methodIdentifier];
		if (method && (method.access & ACC_PUBLIC) && (method.access & ACC_STATIC)) {
			return method;
		}
	}
	return null;
}

function ClassInitializationMethod(klclass) {
	let methodIdentifier = "<clinit>#()V";
	return klclass.vtable[methodIdentifier];
}

function ResolveFieldReference(fieldRef) {
	let klclass = ResolveClass(fieldRef.className);
	
	if (klclass == null) {
		KLLogWarn("Failed to resolve class " + fieldRef.className);
		return null;
	}
	
	let fieldClass = klclass;
	let field = fieldClass.fields[fieldRef.fieldName];
	while (!field && fieldClass.superclassName != null) {
		fieldClass = fieldClass.superclass;
		field = fieldClass.fields[fieldRef.fieldName];
	}
		
	// Fields match by name first, and then by desc. If we get a name match and fail 
	// the desc match, it's a failure, even if in theory there may be a superclass which 
	// defines a field with the same name and the correct type. 
	if (!field || field.type.descriptorString() != fieldRef.descriptor) {
		KLLogWarn("Failed to resolve field " + fieldRef.fieldName + " in " + 
			fieldRef.className + " with descriptor " + fieldRef.descriptor);
		return {};
	}
	
	return { "name": fieldRef.fieldName, "class": fieldClass, "field": field };
}

function ObjectIsA(jobj, className) {
	if (jobj.class.name == className) {
		return true;
	}
	if (IsClassASubclassOf(jobj.class.name, className)) {
		return true;
	}
	if (DoesClassImplementInterface(jobj.class.name, className)) {
		return true;
	}
	return false;
}

// This is a kitchen sink function that is currently far from comprehensive. 
function TypeIsAssignableToType(origin, dest) {
	if (!dest || !origin) {
		debugger;
	}
	
	if (dest.isIdenticalTo(origin)) {
		return true;
	} else if (dest.isBoolean() || dest.isByte() || dest.isChar() || dest.isShort() || dest.isInt()) {
		return origin.isInt();
	} else if (dest.isFloat()) {
		return origin.isFloat();
	} else if (dest.isDouble()) {
		return origin.isDouble();
	} else if (dest.isLong()) {
		return origin.isLong();
	} else if (dest.isReferenceType() && origin.isNull()) {
		// null is assignable to any reference destination.
		return true;
	} else if (dest.isArray()) {
		if (!origin.isArray()) {
			return false;
		}
		if (origin.arrayDimensions() != dest.arrayDimensions()) {
			return false;
		}
		return TypeIsAssignableToType(origin.arrayComponentType(), dest.arrayComponentType());
	} else if (dest.isClass()) {
		if (!origin.isClass() && !origin.isArray()) {
			return false;
		}
		if (origin.className() == dest.className()) {
			return true;
		}
		if (origin.isClass()) {
			if (IsClassASubclassOf(origin.className(), dest.className())) {
				return true;
			}
			if (DoesClassImplementInterface(origin.className(), dest.className())) {
				return true;
			}
		} else if (origin.isArray()) {
			if (IsClassASubclassOf(origin.descriptorString(), dest.className())) {
				return true;
			}
			if (DoesClassImplementInterface(origin.descriptorString(), dest.className())) {
				return true;
			}
		}
		return false;
	} else {
		return origin.isIdenticalTo(dest);
	}
}

// >= 0 means a target was found. negative values mean there is no target for this exception
function HandlerPcForException(klclass, currentPC, exceptionObj, exceptionTable) {
	if (!exceptionTable) {
		return -1;
	}
	for (let i = 0; i < exceptionTable.length; i++) {
		let exceptionEntry = exceptionTable[i];
		if (currentPC >= exceptionEntry.start_pc && currentPC < exceptionEntry.end_pc) {
			// This code range applies. Does the exception match the catch?
			if (exceptionEntry.catch_type == 0) {
				// All exceptions match (this implements 'finally')
				return exceptionEntry.handler_pc;
			}
			// Find target class
			let targetClassRef = klclass.constantPool[exceptionEntry.catch_type];
			let targetClassName = klclass.classNameFromUtf8Constant(targetClassRef.name_index);
			if (ObjectIsA(exceptionObj, targetClassName)) {
				return exceptionEntry.handler_pc;
			}
		}
	}
	return -1;
}

function DebugBacktrace(threadContext) {	
	let threadBacktrace = threadContext.currentBacktrace();
	let backtrace = "";
	for (let i = 0; i < threadBacktrace.length; i++) {
		let frame = threadBacktrace[i];
		let fqmn = frame.className + "." + frame.methodName;
		backtrace += "\t" + (fqmn + "(" + (frame.fileName ? frame.fileName : "unknown") + ":" + (frame.lineNumber ? frame.lineNumber : "??") + ")");
		if (i == 0) {
			backtrace += "\t<---";
		}	
		backtrace += "\n";
	}
	KLLogInfo(backtrace);
	return backtrace;
}

function CreateClassInitFrameIfNeeded(klclass) {
	if (klclass.state == KLCLASS_STATE_INITIALIZED) {
		return null;
	}
	// Single-threaded VM allows us to also skip init entirely if we have already begun it
	if (klclass.state == KLCLASS_STATE_INITIALIZING) {
		return null;
	}
	
	let clinitMethod = ClassInitializationMethod(klclass);
	if (!clinitMethod) {
		klclass.state = KLCLASS_STATE_INITIALIZED;
		return null;
	}
	return new KLStackFrame(clinitMethod);
}

function CreateObjInitFrameIfNeeded(jobj) {
	if (jobj.state == JOBJ_STATE_INITIALIZED) {
		return null;
	}
	if (jobj.state == JOBJ_STATE_INITIALIZING) {
		return null;
	}
	let initIdentifier = "<init>#()V";
	let initMethod = jobj.class.vtable[initIdentifier];
	if (!initMethod) {
		jobj.state = JOBJ_STATE_INITIALIZED;
		return null;
	}
	return new KLStackFrame(initMethod);
}

function CreateObjInitFrameForObjectAndDescriptor(jobj, desc) {
	let initIdentifier = "<init>#" + desc;
	let initMethod = jobj.class.vtable[initIdentifier];
	if (!initMethod) {
		debugger;
		return null;
	}
	return new KLStackFrame(initMethod);
}

function bp(filename, ln) {
	JavaBreakpoints.push({"fileName": filename, "lineNumber": ln});
}

function bpfn(methodName) {
	JavaBreakpoints.push({"methodName": methodName});
}

function ShouldBreakOnMethodStart(threadContext) {
	if (JavaBreakpoints.length == 0) {
		return;
	}
	let frame = threadContext.stack[0];
	let fqmn = frame.method.class.name + "." + frame.method.name;
	for (let i = 0; i < JavaBreakpoints.length; i++) {
		let bp = JavaBreakpoints[i];
		if (bp.methodName != undefined && bp.methodName == fqmn) {
			return true;
		}
	}

	return false;
}

function ShouldBreakOnInstruction(threadContext) {
	if (JavaBreakpoints.length == 0) {
		return;
	}
	
	let frame = threadContext.stack[0];
	
	// Is there a source file name?
	let sourceFileName = frame.method.class.sourceFileName();
	if (!sourceFileName) {
		return;
	}
		
	// Is there a line number table?
	let lineNumbers = frame.method.lineNumbers;
	if (!lineNumbers) {
		return;
	}
	let lineNumber = -1;
	for (let j = 0; j < lineNumbers.length; j++) {
		let lineEntry = lineNumbers[j];
		if (lineEntry.start_pc == frame.pc) {
			lineNumber = lineEntry.line_number
			break;
		}
	}
	
	// See if there's a matching breakpoint.
	for (let i = 0; i < JavaBreakpoints.length; i++) {
		let bp = JavaBreakpoints[i];
		if (bp.fileName != undefined && bp.fileName == sourceFileName && bp.lineNumber == lineNumber) {
			return true;
		}
	}
	
	return false;
}

function KLClassFromLoadedClass(loadedClass) {
	// Resolve the superclass for this class.
	let superclass = ResolveClass(loadedClass.superclassName);	
	
	// Create the class object.
	let klclass = new KLClass(loadedClass, superclass);
	
	// Find and patch in native bindings for this class.
	let classImpls = KLNativeImpls[klclass.name];
	if (classImpls) {
		for (let methodIdentifier in classImpls) {
			let impl = classImpls[methodIdentifier];
			let method = klclass.vtable[methodIdentifier];
			if (!method) {
                // The impl's identifier wasn't found on the class...
                debugger; 
           	}
			if (method.impl != null) {
				debugger;
			}
			if (!method.code && (method.access & ACC_NATIVE) != 0) {
				method.impl = classImpls[methodIdentifier];
			}
		}		
	}
		
	return klclass;
}


//
// invokedynamic support for string concatenation call sites.
//
// javac compiles the + operator on strings into an invokedynamic instruction whose bootstrap
// method is StringConcatFactory.makeConcatWithConstants (or makeConcat). Rather than implement
// the general method handle machinery, we do here what that factory's bytecode strategy would
// do anyway: synthesize a little static method which builds the result with a StringBuilder,
// and bind the call site to it. Running the append calls as real Java code means object
// arguments get proper toString() treatment and numeric formatting matches the JDK's.
//

let KLSyntheticConcatCounter = 0;

// recipe is a JS string in StringConcatFactory format: \u0001 marks the next dynamic argument,
// \u0002 marks the next entry of the constants array, everything else is literal text.
function KLSynthesizeStringConcatMethod(descriptorString, recipe, constants) {
	// Build a small constant pool alongside the code. Entries are 1-indexed.
	let cp = [null];
	function utf8Entry(str) {
		cp.push({ "tag": CONSTANT_Utf8, "bytes": KLUTF8ArrayFromString(str) });
		return cp.length - 1;
	}
	function classEntry(name) {
		let nameIndex = utf8Entry(name);
		cp.push({ "tag": CONSTANT_Class, "name_index": nameIndex });
		return cp.length - 1;
	}
	function methodrefEntry(classIndex, name, desc) {
		let nameIndex = utf8Entry(name);
		let descIndex = utf8Entry(desc);
		cp.push({ "tag": CONSTANT_NameAndType, "name_index": nameIndex, "descriptor_index": descIndex });
		let ntIndex = cp.length - 1;
		cp.push({ "tag": CONSTANT_Methodref, "class_index": classIndex, "name_and_type_index": ntIndex });
		return cp.length - 1;
	}
	function stringEntry(str) {
		let strIndex = utf8Entry(str);
		cp.push({ "tag": CONSTANT_String, "string_index": strIndex });
		return cp.length - 1;
	}

	let sbClassIndex = classEntry("java/lang/StringBuilder");
	let initRefIndex = methodrefEntry(sbClassIndex, "<init>", "()V");
	let toStringRefIndex = methodrefEntry(sbClassIndex, "toString", "()Ljava/lang/String;");
	let appendRefIndexes = {}; // keyed by argument descriptor
	function appendRefIndexForArgDesc(argDesc) {
		if (!appendRefIndexes[argDesc]) {
			appendRefIndexes[argDesc] = methodrefEntry(sbClassIndex, "append", "(" + argDesc + ")Ljava/lang/StringBuilder;");
		}
		return appendRefIndexes[argDesc];
	}

	let methodDescriptor = new KLMethodDescriptor(descriptorString);

	// Arguments sit in the local variable slots of a static method, with longs and doubles
	// taking two slots apiece.
	let argSlots = [];
	let nextSlot = 0;
	for (let i = 0; i < methodDescriptor.argumentCount(); i++) {
		argSlots.push(nextSlot);
		nextSlot += methodDescriptor.argumentTypeAtIndex(i).isCategory2ComputationalType() ? 2 : 1;
	}

	let code = [];
	function emit(bytes) {
		for (let i = 0; i < bytes.length; i++) {
			code.push(bytes[i]);
		}
	}
	function emitWithU16(opcode, value) {
		emit([opcode, (value >> 8) & 0xFF, value & 0xFF]);
	}

	emitWithU16(INSTR_new, sbClassIndex);
	emit([INSTR_dup]);
	emitWithU16(INSTR_invokespecial, initRefIndex);

	let argIndex = 0;
	function emitAppendLiteral(str) {
		if (str.length == 0) {
			return;
		}
		emitWithU16(INSTR_ldc_w, stringEntry(str));
		emitWithU16(INSTR_invokevirtual, appendRefIndexForArgDesc("Ljava/lang/String;"));
	}
	function emitAppendNextArg() {
		let argType = methodDescriptor.argumentTypeAtIndex(argIndex);
		let loadOpcode, appendDesc;
		if (argType.isDouble()) {
			loadOpcode = INSTR_dload; appendDesc = "D";
		} else if (argType.isLong()) {
			loadOpcode = INSTR_lload; appendDesc = "J";
		} else if (argType.isFloat()) {
			loadOpcode = INSTR_fload; appendDesc = "F";
		} else if (argType.isBoolean()) {
			loadOpcode = INSTR_iload; appendDesc = "Z";
		} else if (argType.isChar()) {
			loadOpcode = INSTR_iload; appendDesc = "C";
		} else if (argType.isReferenceType()) {
			loadOpcode = INSTR_aload; appendDesc = "Ljava/lang/Object;";
		} else {
			// int, and the byte/short types which widen to int for append purposes.
			loadOpcode = INSTR_iload; appendDesc = "I";
		}
		emit([loadOpcode, argSlots[argIndex]]);
		emitWithU16(INSTR_invokevirtual, appendRefIndexForArgDesc(appendDesc));
		argIndex++;
	}

	let literal = "";
	let constantIndex = 0;
	for (let i = 0; i < recipe.length; i++) {
		let ch = recipe[i];
		if (ch == "\u0001") {
			emitAppendLiteral(literal);
			literal = "";
			emitAppendNextArg();
		} else if (ch == "\u0002") {
			// Constants fold into the surrounding literal text, like the real factory does.
			literal += constants[constantIndex++];
		} else {
			literal += ch;
		}
	}
	emitAppendLiteral(literal);

	emitWithU16(INSTR_invokevirtual, toStringRefIndex);
	emit([INSTR_areturn]);

	// Wrap the generated method in a synthetic class so that everything downstream (constant
	// pool lookups, backtraces) works exactly as it does for methods loaded from class files.
	let className = "kopiluwak.synthetic.StringConcat$" + (++KLSyntheticConcatCounter);
	let methodInfo = {
		"access_flags": (ACC_PUBLIC | ACC_STATIC | ACC_FINAL | ACC_SYNTHETIC),
		"name_index": utf8Entry("concat"),
		"descriptor_index": utf8Entry(descriptorString),
		"attributes": [ { "attribute_name_index": utf8Entry("Code"), "code": code, "exception_table": [], "attributes": [] } ]
	};
	let loadedClass = new KLLoadedClass(className, "java.lang.Object", (ACC_PUBLIC | ACC_FINAL | ACC_SYNTHETIC),
		cp, [], [], [methodInfo], []);
	let klclass = new KLClass(loadedClass, ResolveClass("java.lang.Object"));
	return klclass.vtableEntry("concat", methodDescriptor);
}

// Resolves an invokedynamic call site to an executable method, or returns null if the call
// site's bootstrap method is anything other than string concatenation (the only kind supported).
function KLResolveStringConcatCallSite(klclass, indyInfo) {
	let bsmAttr = klclass.attributeWithName("BootstrapMethods");
	if (!bsmAttr) {
		return null;
	}
	let bsm = bsmAttr.bootstrap_methods[indyInfo.bootstrap_method_attr_index];
	if (!bsm) {
		return null;
	}
	let methodHandleInfo = klclass.constantPool[bsm.bootstrap_method_ref];
	if (!methodHandleInfo || methodHandleInfo.tag != CONSTANT_MethodHandle) {
		return null;
	}
	let bsmRef = klclass.methodReferenceFromIndex(methodHandleInfo.reference_index);
	if (bsmRef.className != "java.lang.invoke.StringConcatFactory") {
		return null;
	}

	let nameAndType = klclass.constantPool[indyInfo.name_and_type_index];
	let callSiteDescriptor = klclass.descriptorFromUtf8Constant(nameAndType.descriptor_index);

	let recipe;
	let constants = [];
	if (bsmRef.methodName == "makeConcatWithConstants") {
		if (bsm.bootstrap_arguments.length < 1) {
			return null;
		}
		let recipeInfo = klclass.constantPool[bsm.bootstrap_arguments[0]];
		if (!recipeInfo || recipeInfo.tag != CONSTANT_String) {
			return null;
		}
		recipe = klclass.stringFromUtf8Constant(recipeInfo.string_index);
		for (let i = 1; i < bsm.bootstrap_arguments.length; i++) {
			let constInfo = klclass.constantPool[bsm.bootstrap_arguments[i]];
			if (!constInfo || constInfo.tag != CONSTANT_String) {
				// Non-string bootstrap constants never appear for the + operator.
				return null;
			}
			constants.push(klclass.stringFromUtf8Constant(constInfo.string_index));
		}
	} else if (bsmRef.methodName == "makeConcat") {
		let argCount = new KLMethodDescriptor(callSiteDescriptor).argumentCount();
		recipe = "";
		for (let i = 0; i < argCount; i++) {
			recipe += "\u0001";
		}
	} else {
		return null;
	}
	return KLSynthesizeStringConcatMethod(callSiteDescriptor, recipe, constants);
}

let KLJVMStarted = false;
function KLJVMStartup(stdioHooks, logHook) {
	if (KLJVMStarted) {
		KLLogInfo("JVM already started");
		return;
	}
	
	if (logHook != undefined) {
		KLLogOutputFn = logHook;
	}	
	
	if (stdioHooks.out) {
		KLStdout = new KLDirectOutput(stdioHooks.out);
	}
	
	KLLogInfo("Kopiluwak JVM startup: executing java.lang.System.initPhase1");
	
	//Create the VM startup thread.
	let initPhase1Method = ResolveMethodReference({"className": "java.lang.System", "methodName": "initPhase1", "descriptor": "()V"});
	if (initPhase1Method) {
		let ctx = new KLThreadContext(initPhase1Method);
		ctx.exec();
	}
	
	KLLogInfo("JVM: Ready.");
	KLJVMStarted = true;
	
	// let initPhase2Method = ResolveMethodReference({"className": "java.lang.System", "methodName": "initPhase2", "descriptor": "(ZZ)I"});
	// if (initPhase2Method) {
	// 	let ctx = new KLThreadContext(initPhase2Method, [JBooleanFalse, JBooleanFalse]);
	// 	ctx.exec();
	// 	// debugger;
	// }
}

let KLJVMMainThread = null;

function KLJVMExecute(mainClassHex) {
		
	if (!KLJVMStarted) {
		debugger;
		return;
	}
		
	if (!KLJVMMainThread) {
		if (!mainClassHex) {
			debugger;
		}
		let classLoader = new KLClassLoader();
		let clresult = classLoader.loadFromHexString(mainClassHex);
		if (clresult.error) {
			KLLogError("Failed to load class file: " + clresult.error);
			return;
		}
		let loadedClass = clresult.loadedClass;
		let klclass = KLClassFromLoadedClass(loadedClass);
		AddClass(klclass);
		
		// Find the main entry point.
		var mainMethod = FindMainMethod();
		if (mainMethod) {
			KLJVMMainThread = new KLThreadContext(mainMethod);
		} else {
			KLLogError("No class found with public static main entry point");
			return;
		}
	}
		
	if (KLJVMMainThread.state != KLTHREAD_STATE_RUNNING) {
		return;
	}
		
	KLJVMMainThread.exec();
	
	if (KLJVMMainThread.state == KLTHREAD_STATE_ENDED) {
		KLLogInfo("JVM: Execution completed");
		KLJVMMainThread = null;
	} else if (KLJVMMainThread.state == KLTHREAD_STATE_WAITING) {
		KLLogInfo("JVM: Waiting");
	}
}

function KLJVMSubmitInput(fd, inputBytes) {
	if (fd != KLFD_stdin) {
		KLLogWarn("Only stdin file desceriptor is currently recognized for input");
		return;
	}

	for (let i = 0; i < inputBytes.length; i++) {
		KLStdin.submitInput(inputBytes[i]);
	}
	KLFulfillPendingIoRequests();
}

function KLFulfillPendingIoRequests() {
	if (!KLJVMMainThread || KLJVMMainThread.state != KLTHREAD_STATE_WAITING) {
		return;
	}
	
	let ioRequest = KLJVMMainThread.pendingIoRequest;	
	if (ioRequest) {
		if (ioRequest.fd != KLFD_stdin) {
			debugger;
		}
		
		if (KLStdin.available() == 0) {
			return;
		}

		let availBytes = KLStdin.readBytes(ioRequest.len);
		for (let i = 0; i < availBytes.length; i++) {
			ioRequest.buffer.push(availBytes[i]);
		}
		ioRequest.completedLen = availBytes.length;
		KLJVMMainThread.state = KLTHREAD_STATE_RUNNING;
	}
}