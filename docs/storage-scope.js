/* Account-specific browser storage routing. Not an encryption or origin-security boundary. */
(function(root){'use strict';
const BASES=Object.freeze(['echo-chat-v2','echo-prefs-v2','echo-plus-v1','echo-replay-v1']);
function key(base,uid){if(!BASES.includes(base))throw Error('Unknown ECHO storage category.');if(uid===null||uid===undefined||uid==='')return base;if(typeof uid!=='string'||uid.length>128)throw Error('Invalid account identifier.');return base+':account:'+encodeURIComponent(uid);}
function removeAccount(storage,uid){if(typeof uid!=='string'||!uid||uid.length>128)throw Error('Account required.');let success=true;for(const base of BASES){try{storage.removeItem(key(base,uid));}catch{success=false;}}return success;}
const api=Object.freeze({key,removeAccount});
if(typeof module==='object'&&module.exports){module.exports=api;return;}root.EchoStorage=api;
})(typeof globalThis!=='undefined'?globalThis:this);
