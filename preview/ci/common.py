import json
def clock(at):
    return """(function(){var T=Date.parse(%s),D=Date,off=T-D.now();function N(){if(!arguments.length)return new D(D.now()+off);var a=[null].concat([].slice.call(arguments));return new(Function.prototype.bind.apply(D,a))}N.prototype=D.prototype;N.now=function(){return D.now()+off};N.parse=D.parse;N.UTC=D.UTC;window.Date=N})();""" % json.dumps(at)
T = {"fajr": "2026-12-28T05:50:00+04:00", "rise": "2026-12-28T07:10:00+04:00", "morn": "2026-12-28T09:30:00+04:00", "noon": "2026-12-28T12:40:00+04:00",
     "asr": "2026-12-28T16:00:00+04:00", "magh": "2026-12-28T17:40:00+04:00", "dusk": "2026-12-28T18:20:00+04:00", "night": "2026-12-28T21:30:00+04:00"}
