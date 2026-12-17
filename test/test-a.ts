// TEST: MAIN

import {before, describe, it} from "mocha"
require("chai").should()

describe("Anyhow Main Tests", function () {
    let capcon = require("./capture")
    let anyhow = null

    before(function () {
        anyhow = require("../src/index")
    })

    it("Calling log() before setup() warns and defaults to console", function (done) {
        if (anyhow.isReady) {
            return done("Calling isReady should have returned false.")
        }
        if (anyhow.lib != "none") {
            return done("The lib property should return none when isReady = false.")
        }

        let logged = capcon.captureStdout(() => anyhow.info("Log before setup")).toString()

        if (logged.indexOf("please call") && logged.indexOf("setup")) {
            done()
        } else {
            done("Expected warning to call setup() first.")
        }
    })

    it("Passing null lib should fallback to console", function (done) {
        anyhow.setup(null)

        if (!anyhow.isReady) {
            done("Calling isReady should return true.")
        } else {
            done()
        }
    })

    it("Passing empty options should revert to the defaults", function (done) {
        anyhow.options.appName = "another"
        anyhow.options = null

        if (anyhow.options.appName == "another") {
            done("Calling setOptions passing null should have reverted to the defaults")
        } else {
            done()
        }
    })

    it("Log info to console based on simple arguments", function (done) {
        anyhow.setup("console")
        anyhow.uncaughtExceptions = true

        if (!anyhow.isReady) {
            done("Calling isReady should return true.")
        }

        let someString = "This is a string"
        let someNumber = 123
        let someBool = true

        let logged = capcon
            .captureStdout(function scope() {
                anyhow.info(someString, someNumber, someBool)
            })
            .toString()

        if (logged.indexOf("123") > 0) {
            done()
        } else {
            done(`Expected 123 but got '${logged}' on console.`)
        }
    })

    it("Log warn and error as string", function (done) {
        let logged = capcon
            .captureStdout(function scope() {
                anyhow.warn("Test log warn")
                anyhow.error("Test log error", "With 2 arguments")
            })
            .toString()

        if (logged.indexOf("warn") && logged.indexOf("error")) {
            done()
        } else {
            done("Expected 'debug', 'warn' and 'error' on console.")
        }
    })

    it("Log an exception via anyhow.log() and anyhow.console()", function (done) {
        try {
            const obj = {} as any
            obj.somethingUndefined.blablabla()
            done("Call somethingUndefined.blablabla() should throw an exception.")
        } catch (ex) {
            anyhow.log("error", ex)
            anyhow.console("error", ex)
            done()
        }
    })

    it("Log deprecation notice only once", function (done) {
        let logged = capcon
            .captureStdout(function scope() {
                anyhow.deprecated("Test")
                anyhow.deprecated("Test")
                anyhow.deprecated("Test")
                anyhow.deprecated("Test")
            })
            .toString()

        let arr = logged.split("DEPRECATED")

        if (arr.length == 0) {
            done("Expected a 'DEPRECATED' label")
        } else if (arr.length > 1) {
            done(`Deprecation notice should be logged only once, but was ${arr.length}`)
        } else {
            done()
        }
    })

    it("Do not log deprecation if the noDeprecation flag is set", function (done) {
        process["noDeprecation"] = true

        let logged = capcon
            .captureStdout(function scope() {
                anyhow.deprecated("Test")
            })
            .toString()

        process["noDeprecation"] = false

        if (logged.includes("DEPRECATED")) {
            done("Deprecation message should not have been logged")
        } else {
            done()
        }
    })

    it("Log an object inspection", function (done) {
        function Foo() {}

        let logged = capcon
            .captureStdout(function scope() {
                anyhow.inspect()
                anyhow.inspect(null)
                anyhow.inspect(new Foo())
                anyhow.setOptions({timestamp: true})
                anyhow.inspect({
                    a: 1,
                    b: 2,
                    c: {
                        c1: 3,
                        c2: 4
                    },
                    foo: new Foo()
                })
                anyhow.inspect([null, 1, 2])
                anyhow.setOptions({timestamp: false})
            })
            .toString()

        if (logged.indexOf(`"a": 1`)) {
            done()
        } else {
            done(`Object inspection did not return the expected message: ${logged}`)
        }
    })

    it("Output level to console with levelOnConsole = true", function (done) {
        anyhow.setOptions({levelOnConsole: true})

        let logged = capcon
            .captureStdout(function scope() {
                anyhow.info("Test i-n-f-o")
            })
            .toString()

        anyhow.setOptions({levelOnConsole: false})

        if (logged.includes("INFO")) {
            done()
        } else {
            done("Expected 'INFO' on console.")
        }
    })

    it("Log calls passing empty or null arguments", function () {
        anyhow.setOptions({levels: ["debug", "info", "warn", "error"]})

        anyhow.debug()
        anyhow.info()
        anyhow.warn()
        anyhow.error()
        anyhow.info([null], null, {}["invalid"])

        anyhow.setOptions({levels: ["info", "warn", "error"]})
    })

    it("Direct call to anyhow.debug()", function (done) {
        let originalLevels = anyhow.options.levels
        anyhow.setOptions({levels: ["debug"]})

        let logged = capcon
            .captureStdout(function scope() {
                anyhow.debug("This is a debug log via anyhow.debug()")
            })
            .toString()

        anyhow.setOptions({levels: originalLevels})

        if (logged.indexOf("debug log") > 0) {
            done()
        } else {
            done("Expected 'debug log' on console.")
        }
    })

    it("Log full JSON through anyhow.debug()", function () {
        let loggedMessage = null
        const originalLevels = anyhow.options.levels
        const logger = {
            name: "capture",
            log: (_level, message) => {
                loggedMessage = message
            }
        }
        const source = {
            password: "secret",
            nested: {text: "two  spaces"},
            values: [[1, 2]]
        }
        const expected = JSON.stringify({
            password: "[***]",
            nested: {text: "two  spaces"},
            values: [[1, 2]]
        })

        anyhow.setup(logger)
        anyhow.setOptions({levels: ["debug"], compact: true, preprocessors: ["maskSecrets", (args) => args]})
        anyhow.debug(source)
        anyhow.setOptions({levels: originalLevels, preprocessors: null})
        anyhow.setup("console")

        if (loggedMessage != expected) {
            throw `Expected '${expected}' but got '${loggedMessage}'.`
        }
    })

    it("Run custom preprocessors on debug JSON messages", function () {
        let loggedMessage = null
        let preprocessorSawObject = false
        const originalLevels = anyhow.options.levels
        const originalTimestamp = anyhow.options.timestamp
        const logger = {
            name: "capture",
            log: (_level, message) => {
                loggedMessage = message
            }
        }
        const source = {
            token: {ciphertext: "secret ciphertext"},
            nested: {text: "visible"}
        }
        const expected = JSON.stringify({
            token: "[***]",
            nested: {text: "visible"}
        })

        anyhow.setup(logger)
        anyhow.setOptions({
            levels: ["debug"],
            compact: true,
            timestamp: false,
            preprocessors: [
                "maskSecrets",
                (args) =>
                    args.map((arg) => {
                        preprocessorSawObject = preprocessorSawObject || arg?.token?.ciphertext == "secret ciphertext"
                        return arg?.token ? {...arg, token: "[***]"} : arg
                    })
            ]
        })
        anyhow.debug(source)
        anyhow.setup("console")
        anyhow.setOptions({levels: originalLevels, preprocessors: null, timestamp: originalTimestamp})

        if (loggedMessage != expected) {
            throw `Expected '${expected}' but got '${loggedMessage}'.`
        } else if (!preprocessorSawObject) {
            throw "Expected the custom preprocessor to receive the raw object."
        }
    })

    it("Clone arguments before custom preprocessors on debug JSON messages without maskSecrets", function () {
        let loggedMessage = null
        const originalLevels = anyhow.options.levels
        const originalTimestamp = anyhow.options.timestamp
        const originalClone = anyhow.options.preprocessorOptions.clone
        const logger = {
            name: "capture",
            log: (_level, message) => {
                loggedMessage = message
            }
        }
        const source = {
            token: {ciphertext: "secret ciphertext"},
            nested: {text: "visible"}
        }
        const expected = JSON.stringify({
            token: "[***]",
            nested: {text: "visible"}
        })

        anyhow.setup(logger)
        anyhow.setOptions({
            levels: ["debug"],
            compact: true,
            timestamp: false,
            preprocessorOptions: {clone: true},
            preprocessors: [
                "cleanup",
                (args) => {
                    for (const arg of args) {
                        if (arg?.token) {
                            arg.token = "[***]"
                        }
                    }
                    return args
                }
            ]
        })
        anyhow.debug(source)
        anyhow.setup("console")
        anyhow.setOptions({levels: originalLevels, preprocessors: null, timestamp: originalTimestamp, preprocessorOptions: {clone: originalClone}})

        if (loggedMessage != expected) {
            throw `Expected '${expected}' but got '${loggedMessage}'.`
        } else if (source.token.ciphertext != "secret ciphertext") {
            throw "The logged object should not have been mutated."
        }
    })

    it("Direct call to anyhow.log() passing info level and a string", function (done) {
        let logged = capcon
            .captureStdout(function scope() {
                anyhow.log("info", "This is a info log via anyhow.log()")
            })
            .toString()

        if (logged.indexOf("info log") > 0) {
            done()
        } else {
            done("Expected 'info log' on console.")
        }
    })

    it("Do not output using disabled levels", function (done) {
        let originalLevels = anyhow.options.levels
        anyhow.setOptions({levels: []})

        let logged = capcon
            .captureStdout(function scope() {
                anyhow.log("invalidLevel", "This should not come up on the console.")
                anyhow.debug("This should not come up on the console.")
                anyhow.debug([])
                anyhow.debug(null)
                anyhow.info("This should not come up on the console.")
                anyhow.info([])
                anyhow.info(null)
                anyhow.warn("This should not come up on the console.")
                anyhow.warn([])
                anyhow.warn(null)
                anyhow.error("This should not come up on the console.")
                anyhow.error([])
                anyhow.error(null)
            })
            .toString()

        anyhow.setOptions({levels: originalLevels})

        if (logged.indexOf("should not come up") < 0) {
            done()
        } else {
            done("Log call for invalidLevel should have output null.")
        }
    })

    it("Direct call to anyhow.console() passing custom level and a string", function (done) {
        anyhow.setOptions({levels: ["info", "warn", "error", "custom"]})

        let logged = capcon
            .captureStdout(function scope() {
                anyhow.console("custom", "This is a custom log via anyhow.console()")
            })
            .toString()

        if (logged.indexOf("custom log") > 0) {
            done()
        } else {
            done("Expected 'custom log' on console.")
        }
    })

    it("Change and disable console styles", function () {
        delete anyhow.options.styles.warn
        anyhow.warn("This should have no styles on it")

        anyhow.setOptions({styles: null})
        anyhow.info("Styles fully disabled")
        anyhow.setOptions({styles: {info: ["yellow"]}})
        anyhow.info("Info should now be yellow")
    })

    it("Do not debug log if debug is not part of levels", function (done) {
        let message

        let logged = capcon
            .captureStdout(function scope() {
                message = anyhow.debug("This should not be logged")
            })
            .toString()

        let loggedConsole = capcon
            .captureStdout(function scope() {
                message = anyhow.console("debug", "This should not be logged")
            })
            .toString()

        if (message) {
            return done("Calling .debug should have returned null as message.")
        }

        if (logged.indexOf("should not be") > 0) {
            return done("Calling .debug should not output anything on console.")
        }

        if (loggedConsole.indexOf("should not be") > 0) {
            return done("Calling .console with debug level should not output anything.")
        }

        done()
    })

    it("Disable logging using setup() passing 'none'", function (done) {
        anyhow.setup("none")
        anyhow.uncaughtExceptions = false

        let logged = capcon
            .captureStdout(function scope() {
                anyhow.info("Nothing should be logged")
            })
            .trim()

        if (anyhow.lib != "none") {
            done("The logger's name should have been set to 'none'")
        } else if (logged.indexOf("should") > 0) {
            done(`Nothing should be logged, but got: ${logged}`)
        } else if (anyhow.lib != "none") {
            done(`The .lib property should be none, but got: ${anyhow.lib}`)
        } else {
            done()
        }
    })

    it("Setup with a custom logger", function (done) {
        let logger = {
            name: "custom",
            log: (level, message) => {
                console.log(level, message)
            }
        }

        anyhow.setup(logger)

        if (anyhow.logger === logger) {
            done()
        } else {
            done(`The custom logger was not set properly`)
        }
    })

    it("Map log levels for the configured logger", function () {
        let loggedLevel = null
        const logger = {
            name: "custom",
            log: (level) => {
                loggedLevel = level
            }
        }
        const originalLevels = anyhow.options.levels

        anyhow.setup(logger)
        anyhow.setOptions({levels: ["debug"], levelMap: {debug: "trace"}})
        anyhow.debug("Mapped debug level")
        anyhow.setOptions({levels: originalLevels, levelMap: {debug: "debug"}})

        if (loggedLevel != "trace") {
            throw `Expected the logger to receive 'trace' but got '${loggedLevel}'.`
        }
    })

    it("Map log levels to console methods", function () {
        const originalInfo = console.info
        const originalLevels = anyhow.options.levels
        let loggedMessage = null

        try {
            console.info = (message) => {
                loggedMessage = message
            }
            anyhow.setOptions({levels: ["debug"], levelMap: {debug: "info"}})
            anyhow.setup("console")
            anyhow.setOptions({timestamp: false, styles: null})
            anyhow.debug("Mapped console level")
        } finally {
            console.info = originalInfo
            anyhow.setOptions({levels: originalLevels, levelMap: {debug: "debug"}})
        }

        if (!loggedMessage?.includes("Mapped console level")) {
            throw `Expected the mapped console method to log the message, got '${loggedMessage}'.`
        }
    })

    it("Ignore null options on setOptions()", function () {
        const options = anyhow.options
        anyhow.setOptions(null)

        if (anyhow.options !== options) {
            throw "Calling setOptions(null) should not change the options."
        }
    })

    it("Disable masking with an empty maskedFields list", function () {
        let logged = null
        const fields = anyhow.options.preprocessorOptions.maskedFields

        anyhow.setup({name: "capture", log: (_level, message) => (logged = message)})
        anyhow.setOptions({preprocessors: ["maskSecrets"], preprocessorOptions: {maskedFields: []}})
        anyhow.warn({password: "visible"})
        anyhow.setOptions({preprocessors: null, preprocessorOptions: {maskedFields: fields}})
        anyhow.setup("none")

        if (!logged?.includes("visible")) {
            throw `Expected nothing to be masked, got '${logged}'.`
        }
    })

    it("Log uncaught exceptions and unhandled rejections with the registered handlers", function () {
        const logged = []

        anyhow.setup({name: "capture", log: (_level, message) => logged.push(message)})
        anyhow.setOptions({uncaughtExceptions: true, unhandledRejections: true})
        anyhow._uncaughtExceptionHandler(new Error("Thrown"))
        anyhow._unhandledRejectionHandler(new Error("Rejected"))
        anyhow.setOptions({uncaughtExceptions: false, unhandledRejections: false})
        anyhow.setup("none")

        if (!logged[0]?.includes("Uncaught exception") || !logged[1]?.includes("Unhandled rejection")) {
            throw `Expected both handlers to log, got ${JSON.stringify(logged)}`
        } else if (anyhow._uncaughtExceptionHandler || anyhow._unhandledRejectionHandler) {
            throw "Handlers should be removed when disabled."
        }
    })

    it("Register the process handlers only once", function () {
        const exceptionListeners = process.listenerCount("uncaughtException")
        const rejectionListeners = process.listenerCount("unhandledRejection")

        anyhow.setOptions({uncaughtExceptions: true, unhandledRejections: true})
        anyhow.setOptions({timestamp: false})
        anyhow.setOptions({uncaughtExceptions: true, unhandledRejections: true})

        const addedExceptions = process.listenerCount("uncaughtException") - exceptionListeners
        const addedRejections = process.listenerCount("unhandledRejection") - rejectionListeners

        anyhow.setOptions({uncaughtExceptions: false, unhandledRejections: false})

        if (addedExceptions != 1 || addedRejections != 1) {
            throw `Expected one handler each, got ${addedExceptions} and ${addedRejections}.`
        } else if (process.listenerCount("uncaughtException") != exceptionListeners || process.listenerCount("unhandledRejection") != rejectionListeners) {
            throw "Handlers should be removed when disabled."
        }
    })

    it("Fall back to the console for unknown libraries", function () {
        const logged = capcon.captureStdout(() => {
            anyhow.setup("unknown")
            anyhow.logger.log("info", "Logged via the logger")
        })
        anyhow.setOptions({timestamp: false})

        if (anyhow.lib != "console") {
            throw `Expected the console fallback, got '${anyhow.lib}'.`
        } else if (!logged.includes("Logged via the logger")) {
            throw `Expected the fallback logger to log, got '${logged}'.`
        }
    })

    it("Fails to setup with missing or invalid arguments", function (done) {
        try {
            anyhow.setup({wrong: true})
            return done("Calling setup() passing no name should fail")
        } catch (ex) {}

        try {
            anyhow.setup({name: "missingArgs"})
            return done("Calling setup() passing no log or instance should fail")
        } catch (ex) {}

        done()
    })
})
