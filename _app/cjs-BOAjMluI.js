import{Ki as e,Ui as t,Vi as n}from"./index-BGRzin03.js";var r=n(),i=e(t(),1),a=e=>{if(e==null||typeof e==`bigint`||Number.isNaN(e)||e===1/0||e===-1/0)return;if([`string`,`number`,`boolean`].includes(typeof e))return e;if(Array.isArray(e))return e.map(a).filter((e=>e!==void 0));let t={};for(let[n,r]of Object.entries(e)){let e=a(r);e!==void 0&&(t[n]=e)}return t},o=(e,t,n=!1)=>{if(!Array.isArray(e)||!Array.isArray(t))throw Error(`Both arguments should be arrays.`);let r=e.length,i=t.length,a=Array(r+i);if(n){for(let e=0;e<i;e++)a[e]=t[i-e-1];for(let t=0;t<r;t++)a[t+i]=e[t];return a}for(let t=0;t<r;t++)a[t]=e[t];for(let e=0;e<i;e++)a[e+r]=t[e];return a},s=(e,t=new Map)=>{if(typeof e!=`object`||!e)return!1;if(t.has(e))return!0;if(t.set(e,!0),Array.isArray(e)){for(let n=0;n<e.length;n++)if(s(e[n],t))return!0;return!1}for(let n in e)if(s(e[n],t))return!0;return!1},c=(e,t,n,r=1/0,i)=>{if(!e||typeof e!=`object`){let r;if(Number.isNaN(e)||e===1/0||e===-1/0||typeof e==`bigint`||(r=JSON.stringify(e,t,n)),r===void 0)switch(i){case og.throw:throw Error(`Value is not valid in JSON, got ${String(e)}`);case og.stringify:return l(e);default:throw Error(`Should not reach here, please report this bug.`)}return r}let a=r<1?`"..."`:Array.isArray(e)?`[${e.map((e=>c(e,t,n,r-1,i))).join(`,`)}]`:`{${Object.keys(e).map((a=>`"${a}": ${c(e[a],t,n,r-1,i)}`)).join(`, `)}}`;return JSON.stringify(JSON.parse(a),t,n)},l=e=>e===void 0?`undefined`:e===1/0?`Infinity`:e===-1/0?`-Infinity`:Number.isNaN(e)?`NaN`:typeof e==`bigint`?`${e}n`:String(e),u=(e,t=1/0,n=!1,r=og.stringify)=>e===null?`null`:Array.isArray(e)||typeof e==`object`?c(e,void 0,n?1:void 0,t,r):c(e,void 0,void 0,void 0,r),d=e=>typeof e==`boolean`?0:typeof e==`number`?1:typeof e==`string`?2:e===null?3:Array.isArray(e)?4:typeof e==`object`?5:typeof e==`symbol`?6:typeof e==`function`?7:typeof e==`bigint`?8:-1,f=(e,t,n)=>{let r=n.keyOrdersMap?.get(e),i=n.keyOrdersMap?.get(t);if(r!==void 0&&i!==void 0)return r-i;let a=d(e),o=d(t);if(a!==o)return a-o;if(e===null&&t===null||Array.isArray(e)&&Array.isArray(t)||a===5&&o===5)return 0;switch(typeof e){case`number`:return Number.isNaN(e)&&Number.isNaN(t)||e===1/0&&t===1/0||e===-1/0&&t===-1/0?0:e-t;case`string`:return n.ignoreCase&&(e=e.toLowerCase(),t=t.toLowerCase()),e<t?-1:+(e>t);case`boolean`:return+e-t;case`symbol`:case`function`:return String(e).localeCompare(String(t))}if(typeof e==`bigint`&&typeof t==`bigint`){let n=BigInt(e)-BigInt(t);return n<0?-1:+(n>0)}return String(e).localeCompare(String(t))},p=e=>Array.isArray(e)?`array`:e===null?`null`:typeof e,m=(e,t,n,r,i,a,o,s)=>{let c={ignoreCase:s.ignoreCase},l=u(i,s.maxDepth,!0,s.undefinedBehavior).split(`
`),d=u(a,s.maxDepth,!0,s.undefinedBehavior).split(`
`);if(f(i,a,c)!==0){if(s.showModifications){let i=Math.max(l.length,d.length);for(let e=l.length;e<i;e++)l.push(``);for(let e=d.length;e<i;e++)d.push(``);e.push({level:o,type:`modify`,text:n?`"${n}": ${l[0]}`:l[0]});for(let t=1;t<l.length;t++)e.push({level:o+(l[t].match(/^\s+/)?.[0]?.length||0),type:`modify`,text:l[t].replace(/^\s+/,``).replace(/,$/g,``)});for(let t=l.length;t<i;t++)e.push({level:o,type:`equal`,text:``});t.push({level:o,type:`modify`,text:r?`"${r}": ${d[0]}`:d[0]});for(let e=1;e<d.length;e++)t.push({level:o+(d[e].match(/^\s+/)?.[0]?.length||0),type:`modify`,text:d[e].replace(/^\s+/,``).replace(/,$/g,``)});for(let e=d.length;e<i;e++)t.push({level:o,type:`equal`,text:``})}else{e.push({level:o,type:`remove`,text:n?`"${n}": ${l[0]}`:l[0]});for(let t=1;t<l.length;t++)e.push({level:o+(l[t].match(/^\s+/)?.[0]?.length||0),type:`remove`,text:l[t].replace(/^\s+/,``).replace(/,$/g,``)});for(let t=0;t<d.length;t++)e.push({level:o,type:`equal`,text:``});for(let e=0;e<l.length;e++)t.push({level:o,type:`equal`,text:``});t.push({level:o,type:`add`,text:r?`"${r}": ${d[0]}`:d[0]});for(let e=1;e<d.length;e++)t.push({level:o+(d[e].match(/^\s+/)?.[0]?.length||0),type:`add`,text:d[e].replace(/^\s+/,``).replace(/,$/g,``)})}}else{let i=Math.max(l.length,d.length);for(let e=l.length;e<i;e++)l.push(``);for(let e=d.length;e<i;e++)d.push(``);e.push({level:o,type:`equal`,text:n?`"${n}": ${l[0]}`:l[0]});for(let t=1;t<l.length;t++)e.push({level:o+(l[t].match(/^\s+/)?.[0]?.length||0),type:`equal`,text:l[t].replace(/^\s+/,``).replace(/,$/g,``)});t.push({level:o,type:`equal`,text:r?`"${r}": ${d[0]}`:d[0]});for(let e=1;e<d.length;e++)t.push({level:o+(d[e].match(/^\s+/)?.[0]?.length||0),type:`equal`,text:d[e].replace(/^\s+/,``).replace(/,$/g,``)})}},h=(e,t)=>e.sort(((e,n)=>f(e,n,{ignoreCase:t.ignoreCaseForKey}))),g=(e,t,n=1,r,i)=>{if(n>(r.maxDepth||1/0))return[[{level:n,type:`equal`,text:`...`}],[{level:n,type:`equal`,text:`...`}]];let a=[],s=[];if(e===null&&t===null||e===void 0&&t===void 0)return[a,s];if(e==null){let e=c(t,void 0,1,void 0,r.undefinedBehavior).split(`
`);for(let t=0;t<e.length;t++)a.push({level:n,type:`equal`,text:``}),s.push({level:n+(e[t].match(/^\s+/)?.[0]?.length||0),type:`add`,text:e[t].replace(/^\s+/,``).replace(/,$/g,``)});return[a,s]}if(t==null){let t=c(e,void 0,1,void 0,r.undefinedBehavior).split(`
`);for(let e=0;e<t.length;e++)a.push({level:n+(t[e].match(/^\s+/)?.[0]?.length||0),type:`remove`,text:t[e].replace(/^\s+/,``).replace(/,$/g,``)}),s.push({level:n,type:`equal`,text:``});return[a,s]}let l=Object.keys(e),u=Object.keys(t),d=new Map;if(r.preserveKeyOrder){if(r.preserveKeyOrder===`before`){for(let e=0;e<l.length;e++)d.set(l[e],e);for(let e=0;e<u.length;e++)d.has(u[e])||d.set(u[e],l.length+e);u.sort(((e,t)=>d.get(e)-d.get(t)))}else if(r.preserveKeyOrder===`after`){for(let e=0;e<u.length;e++)d.set(u[e],e);for(let e=0;e<l.length;e++)d.has(l[e])||d.set(l[e],u.length+e);l.sort(((e,t)=>d.get(e)-d.get(t)))}}else h(l,r),h(u,r);let _={ignoreCase:r.ignoreCaseForKey,keyOrdersMap:d};for(;l.length||u.length;){let d=l[0],h=u[0],v=f(d,h,_);if(v===0){if(p(e[d])!==p(t[h]))m(a,s,d,h,e[d],t[h],n,r);else if(Array.isArray(e[d])){let[c,l]=i([...e[d]],[...t[h]],d,h,n,r,[],[]);a=o(a,c),s=o(s,l)}else if(e[d]===null)a.push({level:n,type:`equal`,text:`"${d}": null`}),s.push({level:n,type:`equal`,text:`"${h}": null`});else if(typeof e[d]==`object`){let c=g(e[d],t[h],n+1,r,i);a.push({level:n,type:`equal`,text:`"${d}": {`}),(a=o(a,c[0])).push({level:n,type:`equal`,text:`}`}),s.push({level:n,type:`equal`,text:`"${h}": {`}),(s=o(s,c[1])).push({level:n,type:`equal`,text:`}`})}else m(a,s,d,h,e[d],t[h],n,r)}else if(l.length&&u.length){if(v<0){let t=c(e[d],void 0,1,void 0,r.undefinedBehavior).split(`
`);for(let e=0;e<t.length;e++){let r=t[e].replace(/^\s+/,``).replace(/,$/g,``);a.push({level:n+(t[e].match(/^\s+/)?.[0]?.length||0),type:`remove`,text:e?r:`"${d}": ${r}`}),s.push({level:n,type:`equal`,text:``})}}else{let e=c(t[h],void 0,1,void 0,r.undefinedBehavior).split(`
`);for(let t=0;t<e.length;t++){let r=e[t].replace(/^\s+/,``).replace(/,$/g,``);a.push({level:n,type:`equal`,text:``}),s.push({level:n+(e[t].match(/^\s+/)?.[0]?.length||0),type:`add`,text:t?r:`"${h}": ${r}`})}}}else if(l.length){let t=c(e[d],void 0,1,void 0,r.undefinedBehavior).split(`
`);for(let e=0;e<t.length;e++){let r=t[e].replace(/^\s+/,``).replace(/,$/g,``);a.push({level:n+(t[e].match(/^\s+/)?.[0]?.length||0),type:`remove`,text:e?r:`"${d}": ${r}`}),s.push({level:n,type:`equal`,text:``})}}else if(u.length){let e=c(t[h],void 0,1,void 0,r.undefinedBehavior).split(`
`);for(let t=0;t<e.length;t++){let r=e[t].replace(/^\s+/,``).replace(/,$/g,``);a.push({level:n,type:`equal`,text:``}),s.push({level:n+(e[t].match(/^\s+/)?.[0]?.length||0),type:`add`,text:t?r:`"${h}": ${r}`})}}d===void 0?u.shift():h===void 0?l.shift():v===0?(l.shift(),u.shift()):v<0?l.shift():u.shift()}if(a.length!==s.length)throw Error(`Diff error: length not match for left & right, please report a bug with your data.`);return[a,s]},_=function(){this.__data__=[],this.size=0},v=function(e,t){return e===t||e!=e&&t!=t},y=v,b=function(e,t){for(var n=e.length;n--;)if(y(e[n][0],t))return n;return-1},x=b,S=Array.prototype.splice,C=b,w=b,T=b,E=_,D=function(e){var t=this.__data__,n=x(t,e);return!(n<0)&&(n==t.length-1?t.pop():S.call(t,n,1),--this.size,!0)},O=function(e){var t=this.__data__,n=C(t,e);return n<0?void 0:t[n][1]},k=function(e){return w(this.__data__,e)>-1},A=function(e,t){var n=this.__data__,r=T(n,e);return r<0?(++this.size,n.push([e,t])):n[r][1]=t,this};function j(e){var t=-1,n=e==null?0:e.length;for(this.clear();++t<n;){var r=e[t];this.set(r[0],r[1])}}j.prototype.clear=E,j.prototype.delete=D,j.prototype.get=O,j.prototype.has=k,j.prototype.set=A;var ee=j,te=ee,ne=function(){this.__data__=new te,this.size=0},M=function(e){var t=this.__data__,n=t.delete(e);return this.size=t.size,n},re=function(e){return this.__data__.get(e)},ie=function(e){return this.__data__.has(e)},ae=typeof globalThis<`u`?globalThis:typeof window<`u`?window:typeof global<`u`?global:typeof self<`u`?self:{},oe=typeof ae==`object`&&ae&&ae.Object===Object&&ae,N=oe,se=typeof self==`object`&&self&&self.Object===Object&&self,P=N||se||Function(`return this`)(),F=P.Symbol,I=F,ce=Object.prototype,le=ce.hasOwnProperty,ue=ce.toString,L=I?I.toStringTag:void 0,de=function(e){var t=le.call(e,L),n=e[L];try{e[L]=void 0;var r=!0}catch{}var i=ue.call(e);return r&&(t?e[L]=n:delete e[L]),i},et=Object.prototype.toString,tt=de,nt=function(e){return et.call(e)},rt=F?F.toStringTag:void 0,R=function(e){return e==null?e===void 0?`[object Undefined]`:`[object Null]`:rt&&rt in Object(e)?tt(e):nt(e)},it=function(e){var t=typeof e;return e!=null&&(t==`object`||t==`function`)},at=R,ot=it,st,ct=function(e){if(!ot(e))return!1;var t=at(e);return t==`[object Function]`||t==`[object GeneratorFunction]`||t==`[object AsyncFunction]`||t==`[object Proxy]`},lt=P[`__core-js_shared__`],ut=(st=/[^.]+$/.exec(lt&&lt.keys&&lt.keys.IE_PROTO||``))?`Symbol(src)_1.`+st:``,dt=function(e){return!!ut&&ut in e},en=Function.prototype.toString,z=function(e){if(e!=null){try{return en.call(e)}catch{}try{return e+``}catch{}}return``},tn=ct,nn=dt,rn=it,an=z,on=/^\[object .+?Constructor\]$/,sn=Function.prototype,B=Object.prototype,cn=sn.toString,ln=B.hasOwnProperty,un=RegExp(`^`+cn.call(ln).replace(/[\\^$.*+?()[\]{}|]/g,`\\$&`).replace(/hasOwnProperty|(function).*?(?=\\\()| for .+?(?=\\\])/g,`$1.*?`)+`$`),dn=function(e){return!(!rn(e)||nn(e))&&(tn(e)?un:on).test(an(e))},er=function(e,t){return e?.[t]},V=function(e,t){var n=er(e,t);return dn(n)?n:void 0},tr=V(P,`Map`),nr=V(Object,`create`),rr=nr,ir=function(){this.__data__=rr?rr(null):{},this.size=0},ar=function(e){var t=this.has(e)&&delete this.__data__[e];return this.size-=+!!t,t},or=nr,sr=Object.prototype.hasOwnProperty,cr=function(e){var t=this.__data__;if(or){var n=t[e];return n===`__lodash_hash_undefined__`?void 0:n}return sr.call(t,e)?t[e]:void 0},lr=nr,ur=Object.prototype.hasOwnProperty,dr=nr,ei=ir,ti=ar,ni=cr,ri=function(e){var t=this.__data__;return lr?t[e]!==void 0:ur.call(t,e)},ii=function(e,t){var n=this.__data__;return this.size+=+!this.has(e),n[e]=dr&&t===void 0?`__lodash_hash_undefined__`:t,this};function H(e){var t=-1,n=e==null?0:e.length;for(this.clear();++t<n;){var r=e[t];this.set(r[0],r[1])}}H.prototype.clear=ei,H.prototype.delete=ti,H.prototype.get=ni,H.prototype.has=ri,H.prototype.set=ii;var ai=H,oi=ee,si=tr,ci=function(e){var t=typeof e;return t==`string`||t==`number`||t==`symbol`||t==`boolean`?e!==`__proto__`:e===null},li=function(e,t){var n=e.__data__;return ci(t)?n[typeof t==`string`?`string`:`hash`]:n.map},ui=li,di=li,ea=li,ta=li,na=function(e,t){var n=ta(this,e),r=n.size;return n.set(e,t),this.size+=n.size==r?0:1,this},ra=function(){this.size=0,this.__data__={hash:new ai,map:new(si||oi),string:new ai}},ia=function(e){var t=ui(this,e).delete(e);return this.size-=+!!t,t},aa=function(e){return di(this,e).get(e)},oa=function(e){return ea(this,e).has(e)},sa=na;function U(e){var t=-1,n=e==null?0:e.length;for(this.clear();++t<n;){var r=e[t];this.set(r[0],r[1])}}U.prototype.clear=ra,U.prototype.delete=ia,U.prototype.get=aa,U.prototype.has=oa,U.prototype.set=sa;var ca=U,la=ee,ua=tr,da=ca,eo=ee,to=ne,no=M,ro=re,io=ie,ao=function(e,t){var n=this.__data__;if(n instanceof la){var r=n.__data__;if(!ua||r.length<199)return r.push([e,t]),this.size=++n.size,this;n=this.__data__=new da(r)}return n.set(e,t),this.size=n.size,this};function W(e){var t=this.__data__=new eo(e);this.size=t.size}W.prototype.clear=to,W.prototype.delete=no,W.prototype.get=ro,W.prototype.has=io,W.prototype.set=ao;var oo=W,so=ca,co=function(e){return this.__data__.set(e,`__lodash_hash_undefined__`),this},lo=function(e){return this.__data__.has(e)};function uo(e){var t=-1,n=e==null?0:e.length;for(this.__data__=new so;++t<n;)this.add(e[t])}uo.prototype.add=uo.prototype.push=co,uo.prototype.has=lo;var es=uo,ts=function(e,t){for(var n=-1,r=e==null?0:e.length;++n<r;)if(t(e[n],n,e))return!0;return!1},ns=function(e,t){return e.has(t)},rs=function(e,t,n,r,i,a){var o=1&n,s=e.length,c=t.length;if(s!=c&&!(o&&c>s))return!1;var l=a.get(e),u=a.get(t);if(l&&u)return l==t&&u==e;var d=-1,f=!0,p=2&n?new es:void 0;for(a.set(e,t),a.set(t,e);++d<s;){var m=e[d],h=t[d];if(r)var g=o?r(h,m,d,t,e,a):r(m,h,d,e,t,a);if(g!==void 0){if(g)continue;f=!1;break}if(p){if(!ts(t,(function(e,t){if(!ns(p,t)&&(m===e||i(m,e,n,r,a)))return p.push(t)}))){f=!1;break}}else if(m!==h&&!i(m,h,n,r,a)){f=!1;break}}return a.delete(e),a.delete(t),f},is=P.Uint8Array,as=v,os=rs,ss=function(e){var t=-1,n=Array(e.size);return e.forEach((function(e,r){n[++t]=[r,e]})),n},cs=function(e){var t=-1,n=Array(e.size);return e.forEach((function(e){n[++t]=e})),n},ls=F?F.prototype:void 0,us=ls?ls.valueOf:void 0,ds=function(e,t,n,r,i,a,o){switch(n){case`[object DataView]`:if(e.byteLength!=t.byteLength||e.byteOffset!=t.byteOffset)return!1;e=e.buffer,t=t.buffer;case`[object ArrayBuffer]`:return!(e.byteLength!=t.byteLength||!a(new is(e),new is(t)));case`[object Boolean]`:case`[object Date]`:case`[object Number]`:return as(+e,+t);case`[object Error]`:return e.name==t.name&&e.message==t.message;case`[object RegExp]`:case`[object String]`:return e==t+``;case`[object Map]`:var s=ss;case`[object Set]`:var c=1&r;if(s||=cs,e.size!=t.size&&!c)return!1;var l=o.get(e);if(l)return l==t;r|=2,o.set(e,t);var u=os(s(e),s(t),r,i,a,o);return o.delete(e),u;case`[object Symbol]`:if(us)return us.call(e)==us.call(t)}return!1},ec=function(e,t){for(var n=-1,r=t.length,i=e.length;++n<r;)e[i+n]=t[n];return e},tc=Array.isArray,nc=ec,rc=tc,ic=function(e,t,n){var r=t(e);return rc(e)?r:nc(r,n(e))},ac=function(e,t){for(var n=-1,r=e==null?0:e.length,i=0,a=[];++n<r;){var o=e[n];t(o,n,e)&&(a[i++]=o)}return a},oc=function(){return[]},sc=Object.prototype.propertyIsEnumerable,cc=Object.getOwnPropertySymbols,lc=cc?function(e){return e==null?[]:(e=Object(e),ac(cc(e),(function(t){return sc.call(e,t)})))}:oc,uc=function(e,t){for(var n=-1,r=Array(e);++n<e;)r[n]=t(n);return r},dc=function(e){return typeof e==`object`&&!!e},el=R,tl=dc,nl=function(e){return tl(e)&&el(e)==`[object Arguments]`},rl=dc,il=Object.prototype,al=il.hasOwnProperty,ol=il.propertyIsEnumerable,sl=nl(function(){return arguments}())?nl:function(e){return rl(e)&&al.call(e,`callee`)&&!ol.call(e,`callee`)},cl={exports:{}},ll=function(){return!1};(function(e,t){var n=P,r=ll,i=t&&!t.nodeType&&t,a=i&&e&&!e.nodeType&&e,o=a&&a.exports===i?n.Buffer:void 0;e.exports=(o?o.isBuffer:void 0)||r})(cl,cl.exports);var ul=/^(?:0|[1-9]\d*)$/,dl=function(e,t){var n=typeof e;return!!(t??=0x1fffffffffffff)&&(n==`number`||n!=`symbol`&&ul.test(e))&&e>-1&&e%1==0&&e<t},eu=function(e){return typeof e==`number`&&e>-1&&e%1==0&&e<=0x1fffffffffffff},tu=R,nu=eu,ru=dc,G={};G[`[object Float32Array]`]=G[`[object Float64Array]`]=G[`[object Int8Array]`]=G[`[object Int16Array]`]=G[`[object Int32Array]`]=G[`[object Uint8Array]`]=G[`[object Uint8ClampedArray]`]=G[`[object Uint16Array]`]=G[`[object Uint32Array]`]=!0,G[`[object Arguments]`]=G[`[object Array]`]=G[`[object ArrayBuffer]`]=G[`[object Boolean]`]=G[`[object DataView]`]=G[`[object Date]`]=G[`[object Error]`]=G[`[object Function]`]=G[`[object Map]`]=G[`[object Number]`]=G[`[object Object]`]=G[`[object RegExp]`]=G[`[object Set]`]=G[`[object String]`]=G[`[object WeakMap]`]=!1;var iu=function(e){return ru(e)&&nu(e.length)&&!!G[tu(e)]},au=function(e){return function(t){return e(t)}},ou={exports:{}};(function(e,t){var n=oe,r=t&&!t.nodeType&&t,i=r&&e&&!e.nodeType&&e,a=i&&i.exports===r&&n.process;e.exports=function(){try{return i&&i.require&&i.require(`util`).types||a&&a.binding&&a.binding(`util`)}catch{}}()})(ou,ou.exports);var su=iu,cu=au,lu=ou.exports,uu=lu&&lu.isTypedArray,du=uu?cu(uu):su,ed=uc,td=sl,nd=tc,rd=cl.exports,id=dl,ad=du,od=Object.prototype.hasOwnProperty,sd=function(e,t){var n=nd(e),r=!n&&td(e),i=!n&&!r&&rd(e),a=!n&&!r&&!i&&ad(e),o=n||r||i||a,s=o?ed(e.length,String):[],c=s.length;for(var l in e)!t&&!od.call(e,l)||o&&(l==`length`||i&&(l==`offset`||l==`parent`)||a&&(l==`buffer`||l==`byteLength`||l==`byteOffset`)||id(l,c))||s.push(l);return s},cd=Object.prototype,ld=function(e){var t=e&&e.constructor;return e===(typeof t==`function`&&t.prototype||cd)},ud=function(e,t){return function(n){return e(t(n))}}(Object.keys,Object),dd=ld,ef=ud,tf=Object.prototype.hasOwnProperty,nf=ct,rf=eu,af=sd,of=function(e){if(!dd(e))return ef(e);var t=[];for(var n in Object(e))tf.call(e,n)&&n!=`constructor`&&t.push(n);return t},sf=function(e){return e!=null&&rf(e.length)&&!nf(e)},cf=ic,lf=lc,uf=function(e){return sf(e)?af(e):of(e)},df=function(e){return cf(e,uf,lf)},ep=Object.prototype.hasOwnProperty,tp=function(e,t,n,r,i,a){var o=1&n,s=df(e),c=s.length;if(c!=df(t).length&&!o)return!1;for(var l=c;l--;){var u=s[l];if(!(o?u in t:ep.call(t,u)))return!1}var d=a.get(e),f=a.get(t);if(d&&f)return d==t&&f==e;var p=!0;a.set(e,t),a.set(t,e);for(var m=o;++l<c;){var h=e[u=s[l]],g=t[u];if(r)var _=o?r(g,h,u,t,e,a):r(h,g,u,e,t,a);if(!(_===void 0?h===g||i(h,g,n,r,a):_)){p=!1;break}m||=u==`constructor`}if(p&&!m){var v=e.constructor,y=t.constructor;v==y||!(`constructor`in e)||!(`constructor`in t)||typeof v==`function`&&v instanceof v&&typeof y==`function`&&y instanceof y||(p=!1)}return a.delete(e),a.delete(t),p},np=V(P,`DataView`),rp=tr,ip=V(P,`Promise`),ap=V(P,`Set`),op=V(P,`WeakMap`),sp=R,K=z,cp=`[object Map]`,lp=`[object Promise]`,up=`[object Set]`,dp=`[object WeakMap]`,em=`[object DataView]`,tm=K(np),nm=K(rp),rm=K(ip),im=K(ap),am=K(op),q=sp;(np&&q(new np(new ArrayBuffer(1)))!=em||rp&&q(new rp)!=cp||ip&&q(ip.resolve())!=lp||ap&&q(new ap)!=up||op&&q(new op)!=dp)&&(q=function(e){var t=sp(e),n=t==`[object Object]`?e.constructor:void 0,r=n?K(n):``;if(r)switch(r){case tm:return em;case nm:return cp;case rm:return lp;case im:return up;case am:return dp}return t});var om=oo,sm=rs,cm=ds,lm=tp,um=q,dm=tc,eh=cl.exports,th=du,nh=`[object Arguments]`,rh=`[object Array]`,ih=`[object Object]`,ah=Object.prototype.hasOwnProperty,oh=function(e,t,n,r,i,a){var o=dm(e),s=dm(t),c=o?rh:um(e),l=s?rh:um(t),u=(c=c==nh?ih:c)==ih,d=(l=l==nh?ih:l)==ih,f=c==l;if(f&&eh(e)){if(!eh(t))return!1;o=!0,u=!1}if(f&&!u)return a||=new om,o||th(e)?sm(e,t,n,r,i,a):cm(e,t,c,n,r,i,a);if(!(1&n)){var p=u&&ah.call(e,`__wrapped__`),m=d&&ah.call(t,`__wrapped__`);if(p||m){var h=p?e.value():e,g=m?t.value():t;return a||=new om,i(h,g,n,r,a)}}return!!f&&(a||=new om,lm(e,t,n,r,i,a))},sh=dc,ch=function e(t,n,r,i,a){return t===n||(t==null||n==null||!sh(t)&&!sh(n)?t!=t&&n!=n:oh(t,n,r,i,e,a))},lh=function(e,t,n){var r=(n=typeof n==`function`?n:void 0)?n(e,t):void 0;return r===void 0?ch(e,t,void 0,n):!!r},J=(e,t,n)=>n.ignoreCase?typeof e==`string`&&typeof t==`string`&&e.toLowerCase()===t.toLowerCase():typeof e==`symbol`&&typeof t==`symbol`?e.toString()===t.toString():n.recursiveEqual?lh(e,t,((e,t)=>n.ignoreCase&&typeof e==`string`&&typeof t==`string`?e.toLowerCase()===t.toLowerCase():void 0)):e===t,uh=(e,t)=>{if(e===t)return 1;if(e===null||t===null||typeof e!=`object`||typeof t!=`object`)return 0;let n=0;for(let r in e)Object.prototype.hasOwnProperty.call(e,r)&&Object.prototype.hasOwnProperty.call(t,r)&&e[r]===t[r]&&n++;return Math.max(n/Object.keys(e).length,n/Object.keys(t).length)},dh=(e,t,n,r,i)=>{n&&r?(e.push({level:i,type:`equal`,text:`"${n}": [`}),t.push({level:i,type:`equal`,text:`"${r}": [`})):(e.push({level:i,type:`equal`,text:`[`}),t.push({level:i,type:`equal`,text:`[`}))},eg=(e,t,n)=>{e.push({level:n,type:`equal`,text:`]`}),t.push({level:n,type:`equal`,text:`]`})},tg=(e,t,n)=>{e.push({level:n+1,type:`equal`,text:`...`}),t.push({level:n+1,type:`equal`,text:`...`})},ng=(e,t,n,r,i,a,s=[],l=[])=>{if(dh(s,l,n,r,i),i>=(a.maxDepth||1/0))tg(s,l,i);else{let[d,f]=((e,t,n,r,i,a)=>{let s=Array(e.length+1).fill(0).map((()=>Array(t.length+1).fill(0))),l=Array(e.length+1).fill(0).map((()=>Array(t.length+1).fill(0)));for(let t=1;t<=e.length;t++)l[t][0]=`up`;for(let e=1;e<=t.length;e++)l[0][e]=`left`;for(let n=1;n<=e.length;n++)for(let r=1;r<=t.length;r++){let i=p(e[n-1]);i!==p(t[r-1])||i!==`array`&&i!==`object`?J(e[n-1],t[r-1],a)?(s[n][r]=s[n-1][r-1]+1,l[n][r]=`diag`):s[n-1][r]>=s[n][r-1]?(s[n][r]=s[n-1][r],l[n][r]=`up`):(s[n][r]=s[n][r-1],l[n][r]=`left`):a.recursiveEqual?J(e[n-1],t[r-1],a)||uh(e[n-1],t[r-1])>.5?(s[n][r]=s[n-1][r-1]+1,l[n][r]=`diag`):s[n-1][r]>=s[n][r-1]?(s[n][r]=s[n-1][r],l[n][r]=`up`):(s[n][r]=s[n][r-1],l[n][r]=`left`):(s[n][r]=s[n-1][r-1]+1,l[n][r]=`diag`)}let d=e.length,f=t.length,h=[],_=[];for(;d>0||f>0;)if(l[d][f]===`diag`){let s=p(e[d-1]);if(a.recursiveEqual&&(s===`array`||s===`object`)&&J(e[d-1],t[f-1],a)){let n=[],r=[];m(n,r,``,``,e[d-1],t[f-1],i+1,a),h=o(h,n.reverse(),!0),_=o(_,r.reverse(),!0)}else if(s===`array`){let[s,c]=ng(e[d-1],t[f-1],n,r,i+1,a);h=o(h,s.reverse(),!0),_=o(_,c.reverse(),!0)}else if(s===`object`){let[n,r]=g(e[d-1],t[f-1],i+2,a,ng);h.unshift({level:i+1,type:`equal`,text:`}`}),_.unshift({level:i+1,type:`equal`,text:`}`}),h=o(h,n.reverse(),!0),_=o(_,r.reverse(),!0),h.unshift({level:i+1,type:`equal`,text:`{`}),_.unshift({level:i+1,type:`equal`,text:`{`})}else{let n=[],r=[];m(n,r,``,``,e[d-1],t[f-1],i+1,a),h=o(h,n.reverse(),!0),_=o(_,r.reverse(),!0)}d--,f--}else if(l[d][f]===`up`){if(a.showModifications&&d>1&&l[d-1][f]===`left`){let s=p(e[d-1]);if(s===p(t[f-1])){if(s===`array`){let[s,c]=ng(e[d-1],t[f-1],n,r,i+1,a);h=o(h,s.reverse(),!0),_=o(_,c.reverse(),!0)}else if(s===`object`){let[n,r]=g(e[d-1],t[f-1],i+2,a,ng);h.unshift({level:i+1,type:`equal`,text:`}`}),_.unshift({level:i+1,type:`equal`,text:`}`}),h=o(h,n.reverse(),!0),_=o(_,r.reverse(),!0),h.unshift({level:i+1,type:`equal`,text:`{`}),_.unshift({level:i+1,type:`equal`,text:`{`})}else h.unshift({level:i+1,type:`modify`,text:u(e[d-1],void 0,void 0,a.undefinedBehavior)}),_.unshift({level:i+1,type:`modify`,text:u(t[f-1],void 0,void 0,a.undefinedBehavior)})}else{let n=[],r=[];m(n,r,``,``,e[d-1],t[f-1],i+1,a),h=o(h,n.reverse(),!0),_=o(_,r.reverse(),!0)}d--,f--}else{let t=c(e[d-1],void 0,1,void 0,a.undefinedBehavior).split(`
`);for(let e=t.length-1;e>=0;e--)h.unshift({level:i+1+(t[e].match(/^\s+/)?.[0]?.length||0),type:`remove`,text:t[e].replace(/^\s+/,``).replace(/,$/g,``)}),_.unshift({level:i+1,type:`equal`,text:``});d--}}else{let e=c(t[f-1],void 0,1,void 0,a.undefinedBehavior).split(`
`);for(let t=e.length-1;t>=0;t--)h.unshift({level:i+1,type:`equal`,text:``}),_.unshift({level:i+1+(e[t].match(/^\s+/)?.[0]?.length||0),type:`add`,text:e[t].replace(/^\s+/,``).replace(/,$/g,``)});f--}return[h,_]})(e,t,n,r,i,a);s=o(s,d),l=o(l,f)}return eg(s,l,i),[s,l]};function Y(e,t){for(let n of e)if(p(n)===`object`){if(!(t in n))return!1;for(let e of Object.values(n))if(Array.isArray(e)&&!Y(e,t))return!1}else if(Array.isArray(n)&&!Y(n,t))return!1;return!0}var rg=function e(t,n,r,i,a,s,l=[],d=[]){if(!s.compareKey)return X(t,n,r,i,a,s,l,d);let f=e=>e.every((e=>p(e)===`object`));if(!(f(t)&&f(n)&&Y(t,s.compareKey)&&Y(n,s.compareKey)))return X(t,n,r,i,a,s,l,d);if(dh(l,d,r,i,a),a>=(s.maxDepth||1/0))tg(l,d,a);else{let r=new Set,i=new Set;for(let c=0;c<t.length;c++){let f=t[c];if(r.has(c)||p(f)!==`object`||!(s.compareKey in f))continue;let h=f[s.compareKey],_=-1;for(let e=0;e<n.length;e++){if(i.has(e))continue;let t=n[e];if(p(t)===`object`&&s.compareKey in t&&J(h,t[s.compareKey],s)){_=e;break}}if(_!==-1){let t=n[_],h=p(f);if(h!==p(t))m(l,d,``,``,f,t,a+1,s);else if(h===`object`){l.push({level:a+1,type:`equal`,text:`{`}),d.push({level:a+1,type:`equal`,text:`{`});let n=Array.from(new Set([...Object.keys(f),...Object.keys(t)]));for(let r of n){let n=f[r],i=t[r];if(Array.isArray(n)&&Array.isArray(i)){let[t,c]=e(n,i,r,r,a+2,s,[],[]);l=o(l,t),d=o(d,c)}else if(Array.isArray(n)||Array.isArray(i))m(l,d,r,r,n,i,a+2,s);else{let[t,c]=g({[r]:n},{[r]:i},a+2,s,e);l=o(l,t),d=o(d,c)}}l.push({level:a+1,type:`equal`,text:`}`}),d.push({level:a+1,type:`equal`,text:`}`})}else if(h===`array`){let[n,r]=e(f,t,``,``,a+1,s,[],[]);l=o(l,n),d=o(d,r)}else J(f,t,s)?(l.push({level:a+1,type:`equal`,text:u(f,void 0,void 0,s.undefinedBehavior)}),d.push({level:a+1,type:`equal`,text:u(t,void 0,void 0,s.undefinedBehavior)})):s.showModifications?(l.push({level:a+1,type:`modify`,text:u(f,void 0,void 0,s.undefinedBehavior)}),d.push({level:a+1,type:`modify`,text:u(t,void 0,void 0,s.undefinedBehavior)})):(l.push({level:a+1,type:`remove`,text:u(f,void 0,void 0,s.undefinedBehavior)}),l.push({level:a+1,type:`equal`,text:``}),d.push({level:a+1,type:`equal`,text:``}),d.push({level:a+1,type:`add`,text:u(t,void 0,void 0,s.undefinedBehavior)}));r.add(c),i.add(_)}}for(let e=0;e<t.length;e++){if(r.has(e))continue;let n=c(t[e],void 0,1,void 0,s.undefinedBehavior).split(`
`);for(let e=0;e<n.length;e++)l.push({level:a+1+(n[e].match(/^\s+/)?.[0]?.length||0),type:`remove`,text:n[e].replace(/^\s+/,``).replace(/,$/g,``)}),d.push({level:a+1,type:`equal`,text:``})}for(let e=0;e<n.length;e++){if(i.has(e))continue;let t=c(n[e],void 0,1,void 0,s.undefinedBehavior).split(`
`);for(let e=0;e<t.length;e++)l.push({level:a+1,type:`equal`,text:``}),d.push({level:a+1+(t[e].match(/^\s+/)?.[0]?.length||0),type:`add`,text:t[e].replace(/^\s+/,``).replace(/,$/g,``)})}}return eg(l,d,a),[l,d]};function ig(e,t,n,r,i,a,s){let c=[],l=[],u=Array.from(new Set([...Object.keys(e||{}),...Object.keys(t||{})]));for(let d of u){let u=e?e[d]:void 0,f=t?t[d]:void 0;if(Array.isArray(u)&&Array.isArray(f)&&r.compareKey&&s(u,r.compareKey)&&s(f,r.compareKey)){let[e,t]=a(u,f,``,``,n+2,r,[],[]);c=o(c,e),l=o(l,t)}else if(Array.isArray(u)&&Array.isArray(f)){let[e,t]=i(u,f,``,``,n+2,r,[],[]);c=o(c,e),l=o(l,t)}else if(Array.isArray(u)||Array.isArray(f))m(c,l,d,d,u,f,n+2,r);else{let[e,t]=g({[d]:u},{[d]:f},n+2,r,i);c=o(c,e),l=o(l,t)}}return[c,l]}var X=(e,t,n,r,i,a,s=[],c=[])=>{if(e=[...e],t=[...t],dh(s,c,n,r,i),i>=(a.maxDepth||1/0))tg(s,c,i);else for(;e.length||t.length;){let n=e[0],r=t[0],l=p(n),d=p(r);if(e.length&&t.length){if(l!==d)m(s,c,``,``,n,r,i+1,a);else if(a.recursiveEqual&&[`object`,`array`].includes(l)&&J(n,r,a))m(s,c,``,``,n,r,i+1,a);else if(l===`object`){let e,t;s.push({level:i+1,type:`equal`,text:`{`}),c.push({level:i+1,type:`equal`,text:`{`}),a.arrayDiffMethod===`compare-key`?[e,t]=ig(n,r,i,a,X,rg,Y):[e,t]=g(n,r,i+2,a,X),s=o(s,e),c=o(c,t),s.push({level:i+1,type:`equal`,text:`}`}),c.push({level:i+1,type:`equal`,text:`}`})}else if(l===`array`){if(a.compareKey&&Y(n,a.compareKey)&&Y(r,a.compareKey)){let[e,t]=rg(n,r,``,``,i+1,a,[],[]);s=o(s,e),c=o(c,t)}else{let[e,t]=X(n,r,``,``,i+1,a,[],[]);s=o(s,e),c=o(c,t)}}else f(n,r,{ignoreCase:a.ignoreCase})===0?(s.push({level:i+1,type:`equal`,text:u(n,void 0,void 0,a.undefinedBehavior)}),c.push({level:i+1,type:`equal`,text:u(r,void 0,void 0,a.undefinedBehavior)})):a.showModifications?(s.push({level:i+1,type:`modify`,text:u(n,void 0,void 0,a.undefinedBehavior)}),c.push({level:i+1,type:`modify`,text:u(r,void 0,void 0,a.undefinedBehavior)})):(s.push({level:i+1,type:`remove`,text:u(n,void 0,void 0,a.undefinedBehavior)}),s.push({level:i+1,type:`equal`,text:``}),c.push({level:i+1,type:`equal`,text:``}),c.push({level:i+1,type:`add`,text:u(r,void 0,void 0,a.undefinedBehavior)}));e.shift(),t.shift()}else if(e.length){let t=u(n,void 0,!0,a.undefinedBehavior).split(`
`);for(let e=0;e<t.length;e++)s.push({level:i+1+(t[e].match(/^\s+/)?.[0]?.length||0),type:`remove`,text:t[e].replace(/^\s+/,``).replace(/,$/g,``)}),c.push({level:i+1,type:`equal`,text:``});e.shift()}else if(t.length){let e=u(r,void 0,!0,a.undefinedBehavior).split(`
`);for(let t=0;t<e.length;t++)s.push({level:i+1,type:`equal`,text:``}),c.push({level:i+1+(e[t].match(/^\s+/)?.[0]?.length||0),type:`add`,text:e[t].replace(/^\s+/,``).replace(/,$/g,``)});t.shift()}}return eg(s,c,i),[s,c]},ag=(e,t)=>{if(!e||typeof e!=`object`)return e;if(Array.isArray(e)){let n=[...e];return n.sort(((e,n)=>f(e,n,{ignoreCase:t?.ignoreCase}))),n.map((e=>ag(e,t)))}let n={...e};for(let e in n)n[e]=ag(n[e],t);return n},og=function(e){return e.stringify=`stringify`,e.ignore=`ignore`,e.throw=`throw`,e}({}),sg={level:0,type:`equal`,text:``},cg={level:0,type:`equal`,text:`{`},lg={level:0,type:`equal`,text:`}`},ug=class{detectCircular(e){if(this.options.detectCircular&&s(e))throw Error(`Circular reference detected in object (with keys ${Object.keys(e).map((e=>`"${e}"`)).join(`, `)})`)}sortResultLines(e,t){for(let n=0;n<e.length;n++){let n=!1;for(let r=1;r<e.length;r++)if(e[r].type===`remove`&&e[r-1].type===`equal`&&t[r].type===`equal`&&t[r-1].type===`add`){let i=e[r-1];e[r-1]=e[r],e[r]=i;let a=t[r-1];t[r-1]=t[r],t[r]=a,n=!0}if(!n)break}}calculateLineNumbers(e){let t=0;for(let n of e)n.text&&(n.lineNumber=++t)}calculateCommas(e){let t=Array(e.length).fill(0);for(let n=e.length-1;n>0;n--)e[n].text?t[n-1]=n:t[n-1]=t[n];for(let n=0;n<e.length;n++)!e[n].text.endsWith(`{`)&&!e[n].text.endsWith(`[`)&&e[n].text&&t[n]&&e[n].level<=e[t[n]].level&&(e[n].comma=!0)}diff(e,t){this.detectCircular(e),this.detectCircular(t),this.options.arrayDiffMethod!==`unorder-normal`&&this.options.arrayDiffMethod!==`unorder-lcs`||(e=ag(e,this.options),t=ag(t,this.options)),this.options.undefinedBehavior===`ignore`&&(e=a(e)??null,t=a(t)??null);let n=[],r=[],i=p(e);if(i!==p(t)){n=c(e,void 0,1,this.options.maxDepth,this.options.undefinedBehavior).split(`
`).map((e=>({level:e.match(/^\s+/)?.[0]?.length||0,type:`remove`,text:e.replace(/^\s+/,``).replace(/,$/g,``),comma:e.endsWith(`,`)}))),r=c(t,void 0,1,this.options.maxDepth,this.options.undefinedBehavior).split(`
`).map((e=>({level:e.match(/^\s+/)?.[0]?.length||0,type:`add`,text:e.replace(/^\s+/,``).replace(/,$/g,``),comma:e.endsWith(`,`)})));let i=n.length,a=r.length;n=o(n,Array(a).fill(0).map((()=>({...sg})))),r=o(r,Array(i).fill(0).map((()=>({...sg}))),!0)}else i===`object`?([n,r]=g(e,t,1,this.options,this.arrayDiffFunc),n.unshift({...cg}),n.push({...lg}),r.unshift({...cg}),r.push({...lg})):i===`array`?[n,r]=this.arrayDiffFunc(e,t,``,``,0,this.options):e===t?(n=[{level:0,type:`equal`,text:c(e,void 0,void 0,this.options.maxDepth,this.options.undefinedBehavior)}],r=[{level:0,type:`equal`,text:c(t,void 0,void 0,this.options.maxDepth,this.options.undefinedBehavior)}]):this.options.ignoreCase?typeof e==`string`&&typeof t==`string`&&e.toLowerCase()===t.toLowerCase()&&(n=[{level:0,type:`equal`,text:e}],r=[{level:0,type:`equal`,text:t}]):this.options.showModifications?(n=[{level:0,type:`modify`,text:c(e,void 0,void 0,this.options.maxDepth,this.options.undefinedBehavior)}],r=[{level:0,type:`modify`,text:c(t,void 0,void 0,this.options.maxDepth,this.options.undefinedBehavior)}]):(n=[{level:0,type:`remove`,text:c(e,void 0,void 0,this.options.maxDepth,this.options.undefinedBehavior)},{...sg}],r=[{...sg},{level:0,type:`add`,text:c(t,void 0,void 0,this.options.maxDepth,this.options.undefinedBehavior)}]);return this.sortResultLines(n,r),this.calculateLineNumbers(n),this.calculateLineNumbers(r),this.calculateCommas(n),this.calculateCommas(r),[n,r]}constructor({detectCircular:e=!0,maxDepth:t=1/0,showModifications:n=!0,arrayDiffMethod:r=`normal`,ignoreCase:i=!1,ignoreCaseForKey:a=!1,recursiveEqual:o=!1,preserveKeyOrder:s,compareKey:c,undefinedBehavior:l=`stringify`}={}){this.options={detectCircular:e,maxDepth:t,showModifications:n,arrayDiffMethod:r,ignoreCase:i,ignoreCaseForKey:a,recursiveEqual:o,preserveKeyOrder:s,compareKey:c,undefinedBehavior:l},this.arrayDiffFunc=r===`compare-key`?rg:r===`lcs`||r===`unorder-lcs`?ng:X}};function dg(e){let t=[],n=[];for(let r=0;r<e.length;r++){let i=e[r],a=i.level,o=i.text?i.text.trim():``;if(o===``){t.push(``);continue}for(;n.length>a;)n.pop();let s=[];for(let e=1;e<n.length;e++){let t=n[e-1],r=n[e];t.type===`array`?s.push(`[${r.key}]`):s.push(s.length===0?String(r.key):`.${r.key}`)}let c=n[n.length-1],l=null,u=o===`}`||o===`},`||o===`]`||o===`],`;if(c&&c.type===`array`&&!u){let e=c.index,r=[...s,`[${e}]`].join(``);t.push(r);let i=o.startsWith(`{`),a=o.startsWith(`[`);n.push({type:i?`object`:a?`array`:`primitive`,key:e,index:a?0:-1}),c.index++}else if(u)t.push(s.join(``));else{let e=o.match(/^"((?:[^"\\]|\\.)*)"\s*:/);if(e){l=e[1];let r=[...s,s.length===0?l:`.${l}`].join(``);t.push(r);let i=o.slice(e[0].length).trim(),a=i.startsWith(`{`),c=i.startsWith(`[`);n.push({type:a?`object`:c?`array`:`primitive`,key:l,index:c?0:-1})}else if(a===0){t.push(``);let e=o.startsWith(`{`),r=o.startsWith(`[`);n.push({type:e?`object`:r?`array`:`primitive`,key:``,index:r?0:-1})}else t.push(s.join(``))}}return t}function e_(e){if(!e)return``;let t=e.match(/^(.*)\[\d+\]$/);if(t)return t[1];let n=e.lastIndexOf(`.`);return n===-1?``:e.slice(0,n)}function t_(e,t,n,r,i,a,o){if(o===`block`)return!0;if(o===`line`)return!1;let s=n[i]||r[i]||``,c=n[a]||r[a]||``;if(s!==``&&c!==``&&s===c)return!0;let l=!0,u=!0;for(let n=i;n<=a;n++)e[n].type===`equal`&&t[n].type===`add`||(l=!1),t[n].type===`equal`&&e[n].type===`remove`||(u=!1);if(l||u){if(s!==``&&(c.startsWith(`${s}.`)||c.startsWith(`${s}[`)))return!0;let n=e[i].level??t[i].level??0;if((e[a].level??t[a].level??0)>n)return!0;let r=e_(s),o=e_(c);if(r!==``&&r===o)return!0}return!1}function n_(e,t){let n=[],r,i;if(e.length&&t.length)for(e=[...e],t=[...t],r={...e.shift()},i={...t.shift()};;){if(r.start===i.start){let e=Math.min(r.end,i.end);n.push({...r,...i,end:e}),r.start=i.start=e}else if(r.start<i.start){let e=Math.min(r.end,i.start);n.push({...i,...r,end:e}),r.start=e}else{let e=Math.min(r.start,i.end);n.push({...r,...i,end:e}),i.start=e}if(!e.length||!t.length)break;r.start===r.end&&(r={...e.shift()}),i.start===i.end&&(i={...t.shift()})}return e.length||n.push(...t.map((e=>({...e,token:r.token||`plain`})))),t.length||n.push(...e),n}function r_(e,t){let n=[...e],r=n[t];return r?.isEqual?(n[t]={...r,isExpanded:!0,originalStart:r.start,originalEnd:r.end,start:r.start,end:r.end},n):e}function i_(e){return e.map((e=>e.isEqual&&e.isExpanded?{...e,isExpanded:!1,start:e.originalStart??e.start,end:e.originalEnd??e.end}:e))}function a_({rawLeftDiff:e,rawRightDiff:t,oldValue:n,newValue:r,reviewMode:a,reviewGroupingMode:o=`semantic`,onAcceptChange:s,onRejectChange:c,onReviewChange:l,scrollToRawIndex:u,segments:d,setSegments:f}){let p=i.useMemo((()=>dg(e)),[e]),m=i.useMemo((()=>dg(t)),[t]),h=i.useMemo((()=>function(e,t,n,r,i=`semantic`){let a=[],o=null;for(let s=0;s<e.length;s++)e[s].type!==`equal`||t[s].type!==`equal`?o?t_(e,t,n,r,o.startIndex,s,i)?o.endIndex=s:(a.push({id:`change_${a.length}`,type:`modify`,startIndex:o.startIndex,endIndex:o.endIndex,path:``,leftLines:[],rightLines:[]}),o={startIndex:s,endIndex:s}):o={startIndex:s,endIndex:s}:o&&=(a.push({id:`change_${a.length}`,type:`modify`,startIndex:o.startIndex,endIndex:o.endIndex,path:``,leftLines:[],rightLines:[]}),null);return o&&a.push({id:`change_${a.length}`,type:`modify`,startIndex:o.startIndex,endIndex:o.endIndex,path:``,leftLines:[],rightLines:[]}),a.forEach((i=>{let a=!0,o=!0,s=[],c=[];for(let n=i.startIndex;n<=i.endIndex;n++)s.push({...e[n],originalIndex:n}),c.push({...t[n],originalIndex:n}),e[n].type===`equal`&&t[n].type===`add`||(a=!1),t[n].type===`equal`&&e[n].type===`remove`||(o=!1);i.leftLines=s,i.rightLines=c,i.type=a?`add`:o?`remove`:`modify`;let l=``;for(let e=i.startIndex;e<=i.endIndex;e++){let t=n[e]||r[e];if(t){l=t;break}}i.path=l})),a}(e,t,p,m,o)),[e,t,p,m,o]),[g,_]=i.useState({}),v=i.useRef(g),y=i.useRef(h),b=i.useRef(e),x=i.useRef(t);i.useEffect((()=>{v.current=g,y.current=h,b.current=e,x.current=t}),[g,h,e,t]);let S=i.useRef(l);i.useEffect((()=>{S.current=l}),[l]),i.useEffect((()=>{_({})}),[n,r]);let[C,w]=i.useState(-1),T=i.useRef(C),E=i.useCallback((e=>{T.current=e,w(e)}),[]),D=i.useCallback((e=>{_((t=>{let n={...t,[e]:`accepted`},r=y.current.find((t=>t.id===e));return r&&s&&s(r),n}))}),[s]),O=i.useCallback((e=>{_((t=>{let n={...t,[e]:`rejected`},r=y.current.find((t=>t.id===e));return r&&c&&c(r),n}))}),[c]);return i.useEffect((()=>{if(!a||!S.current)return;let e=y.current,t={};e.forEach((e=>{t[e.id]=g[e.id]||`pending`}));let n=function(e,t,n,r){let i=[],a=Array(e.length);for(let e of n)for(let t=e.startIndex;t<=e.endIndex;t++)a[t]=e;for(let n=0;n<e.length;n++){let o=a[n];o&&(r[o.id]||`pending`)===`accepted`?i.push(t[n]):i.push(e[n])}let o=i.map((e=>({text:e.text?e.text.trim():``,level:e.level}))).filter((e=>e.text!==``)),s=[];for(let e=0;e<o.length;e++){let t=o[e],n=o[e+1],r=t.text;r.endsWith(`,`)&&(r=r.slice(0,-1));let i=!1;if(n){let e=n.text,t=r.endsWith(`{`)||r.endsWith(`[`),a=e.startsWith(`}`)||e.startsWith(`]`);t||a||(i=!0)}let a=` `.repeat(5*t.level);s.push(a+r+(i?`,`:``))}let c=s.join(`
`);if(!c.trim())return{};try{return JSON.parse(c)}catch(e){return console.warn(`Failed to parse merged JSON string:`,c,e),null}}(b.current,x.current,e,g);S.current({reviewStates:t,mergedJson:n})}),[g,a]),{reviewStates:g,changeBlocks:h,activeChangeIndex:C,handleAccept:D,handleReject:O,nextChange:i.useCallback((()=>{if(h.length===0)return null;let e=Math.min(T.current+1,h.length-1);E(e);let t=h[e];return t?(u(t.startIndex),t):null}),[h,u,E]),previousChange:i.useCallback((()=>{if(h.length===0)return null;let e=Math.max(T.current-1,0);E(e);let t=h[e];return t?(u(t.startIndex),t):null}),[h,u,E]),scrollToChange:i.useCallback((e=>{e>=0&&e<h.length&&(E(e),u(h[e].startIndex))}),[h,u,E]),scrollToPath:i.useCallback((e=>{let t=p.includes(e)?p.indexOf(e):m.indexOf(e);if(t!==-1){let e=h.findIndex((e=>t>=e.startIndex&&t<=e.endIndex));return e!==-1&&E(e),u(t),!0}return!1}),[p,m,h,u,E]),expandPath:i.useCallback((e=>{let t=p.includes(e)?p.indexOf(e):m.indexOf(e);if(t!==-1){let e=-1;for(let n=0;n<d.length;n++){let r=d[n];if(r.isEqual&&!r.isExpanded&&t>=r.start&&t<r.end){e=n;break}}if(e!==-1)return f((t=>r_(t,e))),!0}return!1}),[p,m,d,f]),collapsePath:i.useCallback((e=>{let t=p.includes(e)?p.indexOf(e):m.indexOf(e);if(t!==-1){let e=-1;for(let n=0;n<d.length;n++){let r=d[n];if(r.isEqual&&r.isExpanded&&t>=(r.originalStart??r.start)&&t<(r.originalEnd??r.end)){e=n;break}}if(e!==-1)return f((t=>t.map(((t,n)=>n===e?{...t,isExpanded:!1,start:t.originalStart??t.start,end:t.originalEnd??t.end}:t)))),!0}return!1}),[p,m,d,f]),expandAll:i.useCallback((()=>{f((e=>e.map((e=>e.isEqual?{...e,isExpanded:!0,originalStart:e.originalStart??e.start,originalEnd:e.originalEnd??e.end}:e))))}),[f]),collapseAll:i.useCallback((()=>{f((e=>i_(e)))}),[f]),getCurrentChange:i.useCallback((()=>h[T.current]||null),[h]),acceptAll:i.useCallback((()=>{_((()=>{let e={};return h.forEach((t=>{e[t.id]=`accepted`,s&&s(t)})),e}))}),[h,s]),rejectAll:i.useCallback((()=>{_((()=>{let e={};return h.forEach((t=>{e[t.id]=`rejected`,c&&c(t)})),e}))}),[h,c])}}function Z(e,t,n){if(!e||typeof getComputedStyle>`u`)return n;try{return getComputedStyle(e).getPropertyValue(t).trim()||n}catch{return n}}function o_(){if(typeof document>`u`)return 20;let e=Number.parseInt(Z(document.documentElement,`--diff-row-height`,``),10);return Number.isNaN(e)?20:e}function Q(e){return e&&typeof e==`object`&&`type`in e&&e.type===`collapsed`}function s_(e){return e.type===`equal`&&e.text.trim()===``?`empty-equal-cell`:``}function c_(e,t){if(!e){t.querySelectorAll(`span.token.search-match`).forEach((e=>e.classList.remove(`search-match`)));return}let n=e.replaceAll(`(`,``).replaceAll(`)`,``),r=new RegExp(n,`gi`);t.querySelectorAll(`span.token`).forEach((e=>{let t=e.textContent||``;r.test(t)?e.classList.add(`search-match`):e.classList.remove(`search-match`)}))}function l_(e,t,n,r,a){let[o,s]=i.useState({term:t??``,results:[],currentIndex:0}),c=i.useRef(null),l=i.useCallback((t=>{s((e=>({...e,term:t}))),c.current&&clearTimeout(c.current),c.current=setTimeout((()=>{let n=function(e,t){if(!e)return[];let n=[],r=new RegExp(e,`gi`);return t.forEach(((e,t)=>{typeof e==`object`&&`text`in e&&r.test(e.text)&&n.push(t)})),n}(t,e);s((e=>({...e,results:n,currentIndex:0})))}),300)}),[e]),u=i.useCallback((e=>{if(o.results.length===0)return;let t=e===`next`?(o.currentIndex+1)%o.results.length:(o.currentIndex-1+o.results.length)%o.results.length;s((e=>({...e,currentIndex:t})));let r=o.results[t];return n&&n(r),r}),[o,n]);return i.useEffect((()=>{if(!r?.current)return;c_(o.term,r.current);let e=new MutationObserver((()=>r.current&&c_(o.term,r.current)));e.observe(r.current,{childList:!0,subtree:!0});let t=a?.current;if(t){let n=()=>setTimeout((()=>r.current&&c_(o.term,r.current)),100);return t.addEventListener(`scroll`,n),()=>{e.disconnect(),t.removeEventListener(`scroll`,n)}}return()=>e.disconnect()}),[o.term,r,a]),i.useEffect((()=>{t!==void 0&&l(t)}),[t,l]),{searchState:o,handleSearch:l,navigateMatch:u}}function u_(e,t){t===void 0&&(t={});var n=t.insertAt;if(e&&typeof document<`u`){var r=document.head||document.getElementsByTagName(`head`)[0],i=document.createElement(`style`);i.type=`text/css`,n===`top`&&r.firstChild?r.insertBefore(i,r.firstChild):r.appendChild(i),i.styleSheet?i.styleSheet.cssText=e:i.appendChild(document.createTextNode(e))}}u_(`/* Built-in palettes. Structural rules live in JsonDiffCustomTheme.css. */

.diff-viewer-container,
.diff-viewer-container[data-theme="default"] {
  --diff-bg: #282a36;
  --diff-fg: #f8f8f2;
  --diff-header-bg: #2f323e;
  --diff-header-fg: #ffffffe5;
  --diff-header-border: #353846;
  --diff-border: #434343;
  --diff-add-border: #a5ff99;
  --diff-add-bg: rgba(100, 182, 67, 0.08);
  --diff-remove-border: #ffaa99;
  --diff-remove-bg: rgba(160, 128, 100, 0.08);
  --diff-modify-border: #ecff99;
  --diff-modify-bg: rgba(182, 180, 67, 0.08);
  --diff-string: #e6db74;
  --diff-number: #ae81ff;
  --diff-key: #66d9ef;
  --diff-invalid-bg: #960050;
  --diff-invalid-fg: #fff;
  --diff-inline-add-bg: rgba(0, 0, 0, 0.08);
  --diff-inline-remove-bg: rgba(0, 0, 0, 0.08);
  --diff-empty-hatch: rgb(69, 69, 70);
  --diff-line-number: #999;
  --diff-row-hover: #53535f54;
  --diff-collapsed-row-bg: #262626;
  --diff-collapsed-fg: rgba(255, 255, 255, 0.7);
  --diff-collapsed-bg: #26262600;
  --diff-button-fg: #fff;
  --diff-button-bg: #1a1a1a;
  --diff-button-hover-border: #649dffab;
  --diff-search-match-bg: #ffeb3b;
  --diff-search-match-fg: #000;
  --diff-accent: #4560f8;
  --diff-stat-add-bg: rgba(100, 182, 67, 0.2);
  --diff-stat-add-border: rgba(100, 182, 67, 0.3);
  --diff-stat-remove-bg: rgba(160, 128, 100, 0.2);
  --diff-stat-remove-border: rgba(160, 128, 100, 0.3);
  --diff-stat-modify-bg: rgba(182, 180, 67, 0.2);
  --diff-stat-modify-border: rgba(182, 180, 67, 0.3);
  --diff-stat-total-bg: rgba(69, 96, 248, 0.2);
  --diff-stat-total-border: rgba(69, 96, 248, 0.3);
  --diff-stat-neutral-bg: rgba(248, 248, 242, 0.1);
  --diff-stat-neutral-border: rgba(248, 248, 242, 0.2);
  --diff-review-active-bg: rgba(0, 122, 204, 0.08);
  --diff-review-active-hover-bg: rgba(0, 122, 204, 0.12);
  --diff-review-accepted-bg: rgba(46, 160, 67, 0.08);
  --diff-review-accepted-hover-bg: rgba(46, 160, 67, 0.12);
  --diff-review-rejected-bg: rgba(248, 81, 73, 0.08);
  --diff-review-rejected-hover-bg: rgba(248, 81, 73, 0.12);
  --diff-review-gutter-border: rgba(255, 255, 255, 0.06);
  --diff-review-gutter-bg: rgba(0, 0, 0, 0.18);
  --diff-review-gutter-active-accent: #007acc;
  --diff-review-gutter-active-bg: rgba(0, 122, 204, 0.16);
  --diff-review-buttons-bg: rgba(40, 42, 54, 0.95);
  --diff-review-buttons-border: rgba(255, 255, 255, 0.1);
  --diff-review-accepted-border: rgba(46, 160, 67, 0.45);
  --diff-review-rejected-border: rgba(248, 81, 73, 0.45);
  --diff-review-btn-fg: #9ca3af;
  --diff-review-accept-fg: #3fb950;
  --diff-review-reject-fg: #f85149;
  --diff-review-btn-hover-fg: #fff;
  --diff-review-accept-active-bg: #2ea043;
  --diff-review-reject-active-bg: #f85149;
  --diff-minimap-equal: #363743;
  --diff-minimap-add: #4caf50;
  --diff-minimap-remove: #f44336;
  --diff-minimap-modify: #ffc107;
  --diff-minimap-search: #ffd700;
  --diff-minimap-current-match: #ff4500;
  --diff-minimap-scroll: #7b7b7b80;
  --diff-minimap-scroll-hover: #7b7b7bcc;
  --sb-track-color: #232e33;
  --sb-thumb-color: #4560f8;
}

/* Primer GitHub Dark */
.diff-viewer-container[data-theme="github-dark"] {
  --diff-bg: #0d1117;
  --diff-fg: #e6edf3;
  --diff-header-bg: #161b22;
  --diff-header-fg: #e6edf3;
  --diff-header-border: #30363d;
  --diff-border: #30363d;
  --diff-add-border: #3fb950;
  --diff-add-bg: #12261e;
  --diff-remove-border: #f85149;
  --diff-remove-bg: #25171c;
  --diff-modify-border: #d29922;
  --diff-modify-bg: rgba(210, 153, 34, 0.12);
  --diff-string: #a5d6ff;
  --diff-number: #79c0ff;
  --diff-key: #7ee787;
  --diff-invalid-bg: #f85149;
  --diff-invalid-fg: #fff;
  --diff-inline-add-bg: #2ea04366;
  --diff-inline-remove-bg: #f8514966;
  --diff-empty-hatch: #21262d;
  --diff-line-number: #6e7681;
  --diff-row-hover: rgba(177, 186, 196, 0.12);
  --diff-collapsed-row-bg: #161b22;
  --diff-collapsed-fg: #8b949e;
  --diff-collapsed-bg: transparent;
  --diff-button-fg: #e6edf3;
  --diff-button-bg: #21262d;
  --diff-button-hover-border: #58a6ff;
  --diff-search-match-bg: #bb800926;
  --diff-search-match-fg: #e6edf3;
  --diff-accent: #58a6ff;
  --diff-stat-add-bg: rgba(63, 185, 80, 0.2);
  --diff-stat-add-border: rgba(63, 185, 80, 0.35);
  --diff-stat-remove-bg: rgba(248, 81, 73, 0.2);
  --diff-stat-remove-border: rgba(248, 81, 73, 0.35);
  --diff-stat-modify-bg: rgba(210, 153, 34, 0.2);
  --diff-stat-modify-border: rgba(210, 153, 34, 0.35);
  --diff-stat-total-bg: rgba(88, 166, 255, 0.2);
  --diff-stat-total-border: rgba(88, 166, 255, 0.35);
  --diff-stat-neutral-bg: rgba(230, 237, 243, 0.08);
  --diff-stat-neutral-border: rgba(230, 237, 243, 0.18);
  --diff-review-active-bg: rgba(56, 139, 253, 0.1);
  --diff-review-active-hover-bg: rgba(56, 139, 253, 0.16);
  --diff-review-accepted-bg: rgba(63, 185, 80, 0.1);
  --diff-review-accepted-hover-bg: rgba(63, 185, 80, 0.16);
  --diff-review-rejected-bg: rgba(248, 81, 73, 0.1);
  --diff-review-rejected-hover-bg: rgba(248, 81, 73, 0.16);
  --diff-review-gutter-border: #30363d;
  --diff-review-gutter-bg: rgba(13, 17, 23, 0.6);
  --diff-review-gutter-active-accent: #1f6feb;
  --diff-review-gutter-active-bg: rgba(56, 139, 253, 0.16);
  --diff-review-buttons-bg: rgba(22, 27, 34, 0.95);
  --diff-review-buttons-border: #30363d;
  --diff-review-accepted-border: rgba(63, 185, 80, 0.45);
  --diff-review-rejected-border: rgba(248, 81, 73, 0.45);
  --diff-review-btn-fg: #8b949e;
  --diff-review-accept-fg: #3fb950;
  --diff-review-reject-fg: #f85149;
  --diff-review-btn-hover-fg: #fff;
  --diff-review-accept-active-bg: #238636;
  --diff-review-reject-active-bg: #da3633;
  --diff-minimap-equal: #21262d;
  --diff-minimap-add: #3fb950;
  --diff-minimap-remove: #f85149;
  --diff-minimap-modify: #d29922;
  --diff-minimap-search: #d4a72c;
  --diff-minimap-current-match: #f85149;
  --diff-minimap-scroll: #7d859080;
  --diff-minimap-scroll-hover: #7d8590cc;
  --sb-track-color: #161b22;
  --sb-thumb-color: #58a6ff;
}

/* Primer GitHub Light */
.diff-viewer-container[data-theme="github-light"] {
  --diff-bg: #ffffff;
  --diff-fg: #1f2328;
  --diff-header-bg: #f6f8fa;
  --diff-header-fg: #1f2328;
  --diff-header-border: #d0d7de;
  --diff-border: #d0d7de;
  --diff-add-border: #1a7f37;
  --diff-add-bg: #dafbe1;
  --diff-remove-border: #cf222e;
  --diff-remove-bg: #ffebe9;
  --diff-modify-border: #9a6700;
  --diff-modify-bg: #fff8c5;
  --diff-string: #0a3069;
  --diff-number: #0550ae;
  --diff-key: #116329;
  --diff-invalid-bg: #ffebe9;
  --diff-invalid-fg: #82071e;
  --diff-inline-add-bg: #aceebb;
  --diff-inline-remove-bg: #ff818266;
  --diff-empty-hatch: #d0d7de;
  --diff-line-number: #656d76;
  --diff-row-hover: rgba(208, 215, 222, 0.45);
  --diff-collapsed-row-bg: #f6f8fa;
  --diff-collapsed-fg: rgba(31, 35, 40, 0.7);
  --diff-collapsed-bg: transparent;
  --diff-button-fg: #1f2328;
  --diff-button-bg: #f6f8fa;
  --diff-button-hover-border: #0969da;
  --diff-search-match-bg: #fff8c5;
  --diff-search-match-fg: #1f2328;
  --diff-accent: #0969da;
  --diff-stat-add-bg: #dafbe1;
  --diff-stat-add-border: rgba(26, 127, 55, 0.35);
  --diff-stat-remove-bg: #ffebe9;
  --diff-stat-remove-border: rgba(207, 34, 46, 0.35);
  --diff-stat-modify-bg: #fff8c5;
  --diff-stat-modify-border: rgba(154, 103, 0, 0.35);
  --diff-stat-total-bg: rgba(9, 105, 218, 0.12);
  --diff-stat-total-border: rgba(9, 105, 218, 0.3);
  --diff-stat-neutral-bg: rgba(31, 35, 40, 0.06);
  --diff-stat-neutral-border: rgba(31, 35, 40, 0.12);
  --diff-review-active-bg: rgba(9, 105, 218, 0.08);
  --diff-review-active-hover-bg: rgba(9, 105, 218, 0.12);
  --diff-review-accepted-bg: rgba(26, 127, 55, 0.08);
  --diff-review-accepted-hover-bg: rgba(26, 127, 55, 0.12);
  --diff-review-rejected-bg: rgba(207, 34, 46, 0.08);
  --diff-review-rejected-hover-bg: rgba(207, 34, 46, 0.12);
  --diff-review-gutter-border: #d0d7de;
  --diff-review-gutter-bg: #f6f8fa;
  --diff-review-gutter-active-accent: #0969da;
  --diff-review-gutter-active-bg: rgba(9, 105, 218, 0.12);
  --diff-review-buttons-bg: rgba(255, 255, 255, 0.96);
  --diff-review-buttons-border: #d0d7de;
  --diff-review-accepted-border: rgba(26, 127, 55, 0.45);
  --diff-review-rejected-border: rgba(207, 34, 46, 0.45);
  --diff-review-btn-fg: #656d76;
  --diff-review-accept-fg: #1a7f37;
  --diff-review-reject-fg: #cf222e;
  --diff-review-btn-hover-fg: #1f2328;
  --diff-review-accept-active-bg: #1a7f37;
  --diff-review-reject-active-bg: #cf222e;
  --diff-minimap-equal: #d0d7de;
  --diff-minimap-add: #1a7f37;
  --diff-minimap-remove: #cf222e;
  --diff-minimap-modify: #9a6700;
  --diff-minimap-search: #bf8700;
  --diff-minimap-current-match: #d1242f;
  --diff-minimap-scroll: #8c959f80;
  --diff-minimap-scroll-hover: #8c959fcc;
  --sb-track-color: #f6f8fa;
  --sb-thumb-color: #0969da;
}

/* Official Nord palette */
.diff-viewer-container[data-theme="nord"] {
  --diff-bg: #2e3440;
  --diff-fg: #d8dee9;
  --diff-header-bg: #3b4252;
  --diff-header-fg: #eceff4;
  --diff-header-border: #434c5e;
  --diff-border: #4c566a;
  --diff-add-border: #a3be8c;
  --diff-add-bg: rgba(163, 190, 140, 0.12);
  --diff-remove-border: #bf616a;
  --diff-remove-bg: rgba(191, 97, 106, 0.12);
  --diff-modify-border: #ebcb8b;
  --diff-modify-bg: rgba(235, 203, 139, 0.12);
  --diff-string: #a3be8c;
  --diff-number: #b48ead;
  --diff-key: #88c0d0;
  --diff-invalid-bg: #bf616a;
  --diff-invalid-fg: #eceff4;
  --diff-inline-add-bg: rgba(163, 190, 140, 0.28);
  --diff-inline-remove-bg: rgba(191, 97, 106, 0.28);
  --diff-empty-hatch: #434c5e;
  --diff-line-number: #4c566a;
  --diff-row-hover: rgba(76, 86, 106, 0.45);
  --diff-collapsed-row-bg: #3b4252;
  --diff-collapsed-fg: #d8dee9;
  --diff-collapsed-bg: transparent;
  --diff-button-fg: #eceff4;
  --diff-button-bg: #3b4252;
  --diff-button-hover-border: #88c0d0;
  --diff-search-match-bg: #ebcb8b;
  --diff-search-match-fg: #2e3440;
  --diff-accent: #88c0d0;
  --diff-stat-add-bg: rgba(163, 190, 140, 0.22);
  --diff-stat-add-border: rgba(163, 190, 140, 0.4);
  --diff-stat-remove-bg: rgba(191, 97, 106, 0.22);
  --diff-stat-remove-border: rgba(191, 97, 106, 0.4);
  --diff-stat-modify-bg: rgba(235, 203, 139, 0.22);
  --diff-stat-modify-border: rgba(235, 203, 139, 0.4);
  --diff-stat-total-bg: rgba(136, 192, 208, 0.22);
  --diff-stat-total-border: rgba(136, 192, 208, 0.4);
  --diff-stat-neutral-bg: rgba(216, 222, 233, 0.1);
  --diff-stat-neutral-border: rgba(216, 222, 233, 0.2);
  --diff-review-active-bg: rgba(136, 192, 208, 0.1);
  --diff-review-active-hover-bg: rgba(136, 192, 208, 0.16);
  --diff-review-accepted-bg: rgba(163, 190, 140, 0.1);
  --diff-review-accepted-hover-bg: rgba(163, 190, 140, 0.16);
  --diff-review-rejected-bg: rgba(191, 97, 106, 0.1);
  --diff-review-rejected-hover-bg: rgba(191, 97, 106, 0.16);
  --diff-review-gutter-border: #434c5e;
  --diff-review-gutter-bg: rgba(46, 52, 64, 0.7);
  --diff-review-gutter-active-accent: #88c0d0;
  --diff-review-gutter-active-bg: rgba(136, 192, 208, 0.16);
  --diff-review-buttons-bg: rgba(59, 66, 82, 0.95);
  --diff-review-buttons-border: #4c566a;
  --diff-review-accepted-border: rgba(163, 190, 140, 0.45);
  --diff-review-rejected-border: rgba(191, 97, 106, 0.45);
  --diff-review-btn-fg: #d8dee9;
  --diff-review-accept-fg: #a3be8c;
  --diff-review-reject-fg: #bf616a;
  --diff-review-btn-hover-fg: #eceff4;
  --diff-review-accept-active-bg: #a3be8c;
  --diff-review-reject-active-bg: #bf616a;
  --diff-minimap-equal: #3b4252;
  --diff-minimap-add: #a3be8c;
  --diff-minimap-remove: #bf616a;
  --diff-minimap-modify: #ebcb8b;
  --diff-minimap-search: #ebcb8b;
  --diff-minimap-current-match: #d08770;
  --diff-minimap-scroll: #4c566a80;
  --diff-minimap-scroll-hover: #4c566acc;
  --sb-track-color: #3b4252;
  --sb-thumb-color: #88c0d0;
}

/* Tokyo Night — enkia/tokyo-night-vscode-theme */
.diff-viewer-container[data-theme="tokyo-night"] {
  --diff-bg: #1a1b26;
  --diff-fg: #c0caf5;
  --diff-header-bg: #16161e;
  --diff-header-fg: #c0caf5;
  --diff-header-border: #292e42;
  --diff-border: #292e42;
  --diff-add-border: #9ece6a;
  --diff-add-bg: rgba(158, 206, 106, 0.12);
  --diff-remove-border: #f7768e;
  --diff-remove-bg: rgba(247, 118, 142, 0.12);
  --diff-modify-border: #e0af68;
  --diff-modify-bg: rgba(224, 175, 104, 0.12);
  --diff-string: #9ece6a;
  --diff-number: #ff9e64;
  --diff-key: #7aa2f7;
  --diff-invalid-bg: #f7768e;
  --diff-invalid-fg: #c0caf5;
  --diff-inline-add-bg: rgba(158, 206, 106, 0.28);
  --diff-inline-remove-bg: rgba(247, 118, 142, 0.28);
  --diff-empty-hatch: #292e42;
  --diff-line-number: #565f89;
  --diff-row-hover: rgba(41, 46, 66, 0.7);
  --diff-collapsed-row-bg: #16161e;
  --diff-collapsed-fg: #a9b1d6;
  --diff-collapsed-bg: transparent;
  --diff-button-fg: #c0caf5;
  --diff-button-bg: #24283b;
  --diff-button-hover-border: #7aa2f7;
  --diff-search-match-bg: #e0af68;
  --diff-search-match-fg: #1a1b26;
  --diff-accent: #7aa2f7;
  --diff-stat-add-bg: rgba(158, 206, 106, 0.22);
  --diff-stat-add-border: rgba(158, 206, 106, 0.4);
  --diff-stat-remove-bg: rgba(247, 118, 142, 0.22);
  --diff-stat-remove-border: rgba(247, 118, 142, 0.4);
  --diff-stat-modify-bg: rgba(224, 175, 104, 0.22);
  --diff-stat-modify-border: rgba(224, 175, 104, 0.4);
  --diff-stat-total-bg: rgba(122, 162, 247, 0.22);
  --diff-stat-total-border: rgba(122, 162, 247, 0.4);
  --diff-stat-neutral-bg: rgba(192, 202, 245, 0.08);
  --diff-stat-neutral-border: rgba(192, 202, 245, 0.18);
  --diff-review-active-bg: rgba(122, 162, 247, 0.1);
  --diff-review-active-hover-bg: rgba(122, 162, 247, 0.16);
  --diff-review-accepted-bg: rgba(158, 206, 106, 0.1);
  --diff-review-accepted-hover-bg: rgba(158, 206, 106, 0.16);
  --diff-review-rejected-bg: rgba(247, 118, 142, 0.1);
  --diff-review-rejected-hover-bg: rgba(247, 118, 142, 0.16);
  --diff-review-gutter-border: #292e42;
  --diff-review-gutter-bg: rgba(22, 22, 30, 0.7);
  --diff-review-gutter-active-accent: #7aa2f7;
  --diff-review-gutter-active-bg: rgba(122, 162, 247, 0.16);
  --diff-review-buttons-bg: rgba(36, 40, 59, 0.95);
  --diff-review-buttons-border: #292e42;
  --diff-review-accepted-border: rgba(158, 206, 106, 0.45);
  --diff-review-rejected-border: rgba(247, 118, 142, 0.45);
  --diff-review-btn-fg: #a9b1d6;
  --diff-review-accept-fg: #9ece6a;
  --diff-review-reject-fg: #f7768e;
  --diff-review-btn-hover-fg: #c0caf5;
  --diff-review-accept-active-bg: #9ece6a;
  --diff-review-reject-active-bg: #f7768e;
  --diff-minimap-equal: #24283b;
  --diff-minimap-add: #9ece6a;
  --diff-minimap-remove: #f7768e;
  --diff-minimap-modify: #e0af68;
  --diff-minimap-search: #e0af68;
  --diff-minimap-current-match: #ff9e64;
  --diff-minimap-scroll: #565f8980;
  --diff-minimap-scroll-hover: #565f89cc;
  --sb-track-color: #16161e;
  --sb-thumb-color: #7aa2f7;
}

/* Solarized Light — ethanschoonover.com/solarized */
.diff-viewer-container[data-theme="solarized-light"] {
  --diff-bg: #fdf6e3;
  --diff-fg: #657b83;
  --diff-header-bg: #eee8d5;
  --diff-header-fg: #586e75;
  --diff-header-border: #93a1a1;
  --diff-border: #93a1a1;
  --diff-add-border: #859900;
  --diff-add-bg: rgba(133, 153, 0, 0.12);
  --diff-remove-border: #dc322f;
  --diff-remove-bg: rgba(220, 50, 47, 0.1);
  --diff-modify-border: #b58900;
  --diff-modify-bg: rgba(181, 137, 0, 0.12);
  --diff-string: #2aa198;
  --diff-number: #d33682;
  --diff-key: #268bd2;
  --diff-invalid-bg: #dc322f;
  --diff-invalid-fg: #fdf6e3;
  --diff-inline-add-bg: rgba(133, 153, 0, 0.22);
  --diff-inline-remove-bg: rgba(220, 50, 47, 0.18);
  --diff-empty-hatch: #eee8d5;
  --diff-line-number: #93a1a1;
  --diff-row-hover: rgba(238, 232, 213, 0.85);
  --diff-collapsed-row-bg: #eee8d5;
  --diff-collapsed-fg: #586e75;
  --diff-collapsed-bg: transparent;
  --diff-button-fg: #586e75;
  --diff-button-bg: #eee8d5;
  --diff-button-hover-border: #268bd2;
  --diff-search-match-bg: #b58900;
  --diff-search-match-fg: #fdf6e3;
  --diff-accent: #268bd2;
  --diff-stat-add-bg: rgba(133, 153, 0, 0.2);
  --diff-stat-add-border: rgba(133, 153, 0, 0.4);
  --diff-stat-remove-bg: rgba(220, 50, 47, 0.16);
  --diff-stat-remove-border: rgba(220, 50, 47, 0.35);
  --diff-stat-modify-bg: rgba(181, 137, 0, 0.2);
  --diff-stat-modify-border: rgba(181, 137, 0, 0.4);
  --diff-stat-total-bg: rgba(38, 139, 210, 0.16);
  --diff-stat-total-border: rgba(38, 139, 210, 0.35);
  --diff-stat-neutral-bg: rgba(101, 123, 131, 0.08);
  --diff-stat-neutral-border: rgba(101, 123, 131, 0.18);
  --diff-review-active-bg: rgba(38, 139, 210, 0.1);
  --diff-review-active-hover-bg: rgba(38, 139, 210, 0.16);
  --diff-review-accepted-bg: rgba(133, 153, 0, 0.1);
  --diff-review-accepted-hover-bg: rgba(133, 153, 0, 0.16);
  --diff-review-rejected-bg: rgba(220, 50, 47, 0.1);
  --diff-review-rejected-hover-bg: rgba(220, 50, 47, 0.16);
  --diff-review-gutter-border: #93a1a1;
  --diff-review-gutter-bg: #eee8d5;
  --diff-review-gutter-active-accent: #268bd2;
  --diff-review-gutter-active-bg: rgba(38, 139, 210, 0.14);
  --diff-review-buttons-bg: rgba(253, 246, 227, 0.96);
  --diff-review-buttons-border: #93a1a1;
  --diff-review-accepted-border: rgba(133, 153, 0, 0.45);
  --diff-review-rejected-border: rgba(220, 50, 47, 0.45);
  --diff-review-btn-fg: #657b83;
  --diff-review-accept-fg: #859900;
  --diff-review-reject-fg: #dc322f;
  --diff-review-btn-hover-fg: #073642;
  --diff-review-accept-active-bg: #859900;
  --diff-review-reject-active-bg: #dc322f;
  --diff-minimap-equal: #eee8d5;
  --diff-minimap-add: #859900;
  --diff-minimap-remove: #dc322f;
  --diff-minimap-modify: #b58900;
  --diff-minimap-search: #b58900;
  --diff-minimap-current-match: #cb4b16;
  --diff-minimap-scroll: #93a1a180;
  --diff-minimap-scroll-hover: #93a1a1cc;
  --sb-track-color: #eee8d5;
  --sb-thumb-color: #268bd2;
}
`);function d_(e,t=`strict`){if(t===`strict`||e==null)return e;if(t===`type-aware`){if(typeof e==`string`){let t=Number(e);if(!Number.isNaN(t)&&e.trim()!==``)return t;if(e===`true`)return!0;if(e===`false`)return!1}return e}return t===`loose`&&typeof e==`string`&&e.trim()===``?null:e}function e1(e,t){let n=new Set(t.ignorePaths??[]),r=new Set(t.ignoreKeys??[]);return function e(i,a=``){if(i==null)return i;if(typeof i!=`object`)return d_(i,t.compareStrategy);if(Array.isArray(i))return i.map(((t,n)=>e(t,a?`${a}[${n}]`:`[${n}]`)));let o={};for(let s in i){if(!Object.prototype.hasOwnProperty.call(i,s)||r.has(s))continue;let c=a?`${a}.${s}`:s;if(n.has(c))continue;let l=i[s];o[s]=typeof l==`object`&&l?e(l,c):d_(l,t.compareStrategy)}return o}(e)}function t1(e,t=[]){return Array.isArray(e)?(t.push(e),e.forEach((e=>{typeof e==`object`&&e&&t1(e,t)}))):typeof e==`object`&&e&&Object.values(e).forEach((e=>{t1(e,t)})),t}function n1(e,t){return!(!Array.isArray(e)||e.length===0||!t)&&e.every((e=>typeof e==`object`&&!!e&&t in e&&e[t]!==void 0&&e[t]!==null))}function r1(e,t){let n=new Map;return Array.isArray(e)&&t&&e.forEach((e=>{if(typeof e==`object`&&e&&t in e){let r=e[t];r!=null&&n.set(r,e)}})),n}function i1(e,t){if(e===t)return!1;if(typeof e!=typeof t)return!0;if(typeof e!=`object`||!e||t===null)return e!==t;let n=Object.keys(e),r=Object.keys(t);if(n.length!==r.length)return!0;for(let i of n)if(!r.includes(i)||i1(e[i],t[i]))return!0;return!1}function a1(e,t,n){if(!e||!t||!n||typeof n!=`string`)return{added:0,removed:0,modified:0,total:0};try{let r=t1(e),i=t1(t),a=r.filter((e=>n1(e,n))),o=i.filter((e=>n1(e,n)));if(a.length===0&&o.length===0)return{added:0,removed:0,modified:0,total:0};let s=0,c=0,l=0,u=new Set,d=new Set;return a.forEach(((e,t)=>{try{let r=`${t}-${e.length}-${JSON.stringify(e.map((e=>e[n])).sort())}`;if(u.has(r))return;u.add(r);let i=o.find(((t,r)=>{try{let i=`${r}-${t.length}-${JSON.stringify(t.map((e=>e[n])).sort())}`;if(d.has(i))return!1;let a=e.map((e=>e[n])).sort(),o=t.map((e=>e[n])).sort();return a.filter((e=>o.includes(e))).length>0}catch(e){return console.warn(`Error processing new array:`,e),!1}}));if(i){let t=`${o.indexOf(i)}-${i.length}-${JSON.stringify(i.map((e=>e[n])).sort())}`;d.add(t);let r=r1(e,n),a=r1(i,n);for(let[e,t]of a)r.has(e)?i1(r.get(e),t)&&l++:s++;for(let[e]of r)a.has(e)||c++}else c+=e.length}catch(e){console.warn(`Error processing old array:`,e)}})),o.forEach(((e,t)=>{try{let r=`${t}-${e.length}-${JSON.stringify(e.map((e=>e[n])).sort())}`;if(d.has(r))return;d.add(r),s+=e.length}catch(e){console.warn(`Error processing new array:`,e)}})),{added:s,removed:c,modified:l,total:s+c+l}}catch(e){return console.warn(`Error calculating object count stats:`,e),{added:0,removed:0,modified:0,total:0}}}u_(`:root {
  --diff-row-height: 20px;
}

.virtual-json-diff-list-container {
  scrollbar-width: none;
  --sb-size: 6px;
}

.diff-viewer-container {
  --diff-review-gutter-width: 40px;
  background-color: var(--diff-bg);
  color: var(--diff-fg);
  font-size: 12px;
  text-align: left;
  padding-bottom: 12px;
}

.json-diff-viewer.json-diff-viewer-theme-custom {
  background: var(--diff-bg);
  color: var(--diff-fg);
  width: 100%;
  border-spacing: 0;
  font-family:
    -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, "Helvetica Neue", Arial, "Noto Sans", sans-serif,
    "Apple Color Emoji", "Segoe UI Emoji", "Segoe UI Symbol", "Noto Color Emoji";
}

/* ADD REMOVE MODIFY COLORS */
.json-diff-viewer.json-diff-viewer-theme-custom .line-add {
  border-left: 1px solid var(--diff-add-border);
  background: var(--diff-add-bg);
}

.json-diff-viewer.json-diff-viewer-theme-custom .line-remove {
  border-left: 1px solid var(--diff-remove-border);
  background: var(--diff-remove-bg);
}

.json-diff-viewer.json-diff-viewer-theme-custom .line-modify {
  border-left: 1px solid var(--diff-modify-border);
  background: var(--diff-modify-bg);
}

/* LINE COUNT DISPLAY */
.diff-viewer-container .line-count-display {
  display: flex;
  gap: 12px;
  margin-top: 5px;
  align-items: center;
  font-size: 11px;
  color: var(--diff-fg);
  margin-left: auto;
  justify-content: space-between;
}

.diff-viewer-container .line-count-item-sub-holder {
  display: flex;
  align-items: center;
  gap: 4px;
}

.diff-viewer-container .line-count-item {
  padding: 2px 6px;
  border-radius: 3px;
  font-weight: 500;
  white-space: nowrap;
}

.diff-viewer-container .line-count-item.added {
  background: var(--diff-stat-add-bg);
  color: var(--diff-add-border);
  border: 1px solid var(--diff-stat-add-border);
}

.diff-viewer-container .line-count-item.removed {
  background: var(--diff-stat-remove-bg);
  color: var(--diff-remove-border);
  border: 1px solid var(--diff-stat-remove-border);
}

.diff-viewer-container .line-count-item.modified {
  background: var(--diff-stat-modify-bg);
  color: var(--diff-modify-border);
  border: 1px solid var(--diff-stat-modify-border);
}

.diff-viewer-container .line-count-item.total {
  background: var(--diff-stat-total-bg);
  color: var(--diff-accent);
  border: 1px solid var(--diff-stat-total-border);
}

.diff-viewer-container .line-count-item.no-changes {
  background: var(--diff-stat-neutral-bg);
  color: var(--diff-fg);
  border: 1px solid var(--diff-stat-neutral-border);
}

/* OBJECT COUNT DISPLAY */
.diff-viewer-container .object-count-display {
  display: flex;
  gap: 12px;
  margin-top: 5px;
  align-items: center;
  font-size: 11px;
  color: var(--diff-fg);
  margin-left: auto;
  justify-content: space-between;
}

.diff-viewer-container .object-count-item-sub-holder {
  display: flex;
  align-items: center;
  gap: 4px;
}

.diff-viewer-container .object-count-item {
  padding: 2px 6px;
  border-radius: 3px;
  font-weight: 500;
  white-space: nowrap;
}

.diff-viewer-container .object-count-item.added {
  background: var(--diff-stat-add-bg);
  color: var(--diff-add-border);
  border: 1px solid var(--diff-stat-add-border);
}

.diff-viewer-container .object-count-item.removed {
  background: var(--diff-stat-remove-bg);
  color: var(--diff-remove-border);
  border: 1px solid var(--diff-stat-remove-border);
}

.diff-viewer-container .object-count-item.modified {
  background: var(--diff-stat-modify-bg);
  color: var(--diff-modify-border);
  border: 1px solid var(--diff-stat-modify-border);
}

.diff-viewer-container .object-count-item.total {
  background: var(--diff-stat-total-bg);
  color: var(--diff-accent);
  border: 1px solid var(--diff-stat-total-border);
}

.diff-viewer-container .object-count-item.no-changes {
  background: var(--diff-stat-neutral-bg);
  color: var(--diff-fg);
  border: 1px solid var(--diff-stat-neutral-border);
}

.json-diff-viewer.json-diff-viewer-theme-custom .empty-equal-cell {
  opacity: 0.4;
  background: repeating-linear-gradient(
    -53deg,
    var(--diff-empty-hatch),
    var(--diff-empty-hatch) 1.5px,
    var(--diff-bg) 1.5px,
    var(--diff-bg) 4px
  );
  background-attachment: fixed;
}

/* EDITOR COLORS  */
.json-diff-viewer.json-diff-viewer-theme-custom .inline-diff-add {
  background: var(--diff-inline-add-bg);
  text-decoration: underline;
  word-break: break-all;
}
.json-diff-viewer.json-diff-viewer-theme-custom .inline-diff-remove {
  background: var(--diff-inline-remove-bg);
  text-decoration: line-through;
  word-break: break-all;
}

.json-diff-viewer.json-diff-viewer-theme-custom .string {
  color: var(--diff-string);
}

.json-diff-viewer.json-diff-viewer-theme-custom .number,
.json-diff-viewer.json-diff-viewer-theme-custom .boolean,
.json-diff-viewer.json-diff-viewer-theme-custom .null {
  color: var(--diff-number);
}

.json-diff-viewer.json-diff-viewer-theme-custom .key {
  color: var(--diff-key);
}

.json-diff-viewer.json-diff-viewer-theme-custom .invalid {
  background: var(--diff-invalid-bg);
  color: var(--diff-invalid-fg);
}

.diff-viewer-container button {
  border-radius: 4px;
  border: 1px solid transparent;
  font-size: 1em;
  font-weight: 500;
  font-family: inherit;
  color: var(--diff-button-fg);
  background-color: var(--diff-button-bg);
  cursor: pointer;
  transition: border-color 0.25s;
}

.diff-viewer-container button:hover {
  border-color: var(--diff-button-hover-border);
}

.diff-viewer-container button:focus,
.diff-viewer-container button:focus-visible {
  outline: 4px auto -webkit-focus-ring-color;
}

.diff-viewer-container .collapsed-button button {
  height: 20px;
  color: var(--diff-collapsed-fg);
  padding: 0px 8px;
  line-height: 20px;
  display: flex;
  justify-content: center;
  align-items: center;
  background: var(--diff-collapsed-bg);
  border-width: 1px;
  border-color: var(--diff-border);
  cursor: pointer;
}

.diff-viewer-container .hide-all-button {
  text-align: right;
  margin-top: 10px;
}

.diff-viewer-container .hide-all-button button {
  height: 28px;
  padding: 0 8px;
  line-height: 20px;
  background: var(--diff-collapsed-bg);
  color: var(--diff-button-fg);
  border-width: 1px;
  border-color: var(--diff-border);
  cursor: pointer;
}

/* HEADER */
.diff-viewer-container .json-diff-header {
  background: var(--diff-header-bg);
  padding: 10px;
  border-bottom: 1px solid var(--diff-header-border);
  color: var(--diff-header-fg);
  font-family:
    -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, "Helvetica Neue", Arial, "Noto Sans", sans-serif,
    "Apple Color Emoji", "Segoe UI Emoji", "Segoe UI Symbol", "Noto Color Emoji";
}

.diff-viewer-container .json-diff-header .json-diff-title-container {
  width: 100%;
  display: flex;
  flex-direction: row;
}

.diff-viewer-container .json-diff-header .json-diff-title-container div {
  flex: 0.495;
}

/* HEADER SEARCH */
.diff-viewer-container .json-diff-header .search-container {
  margin-bottom: 8px;
  width: 100%;
}

.diff-viewer-container .json-diff-header .search-input-container {
  display: flex;
  align-items: center;
  gap: 10px;
}

.diff-viewer-container .json-diff-header .search-input-container svg {
  width: 1em;
  height: 1em;
  color: var(--diff-header-fg);
}

.diff-viewer-container .json-diff-header .search-input-container input {
  border: 1px solid var(--diff-border);
  border-radius: 4px;
  padding: 6px;
  width: 100%;
  background: var(--diff-header-bg);
  color: var(--diff-header-fg);
}

.diff-viewer-container .json-diff-header .search-results {
  margin-top: 3px;
  margin-bottom: 8px;
  display: flex;
  align-items: center;
  gap: 8px;
}

.diff-viewer-container .json-diff-header .search-results button {
  height: 20px;
  padding: 0 8px;
  line-height: 20px;
  background: var(--diff-collapsed-bg);
  border-width: 1px;
  border-color: var(--diff-border);
  cursor: pointer;
  color: var(--diff-button-fg);
}

.json-diff-viewer.json-diff-viewer-theme-custom .search-match {
  background-color: var(--diff-search-match-bg);
  padding: 0 2px;
  border-radius: 2px;
  color: var(--diff-search-match-fg);
}

/* WEBKIT SCROLLBAR */
.json-diff-viewer-virtual pre::-webkit-scrollbar {
  display: none;
}

.virtual-json-diff-list-container::-webkit-scrollbar {
  width: var(--sb-size);
  display: none;
}

.virtual-json-diff-list-container::-webkit-scrollbar-track {
  background: var(--sb-track-color);
  display: none;
  border-radius: 3px;
}

.virtual-json-diff-list-container::-webkit-scrollbar-thumb {
  background: var(--sb-thumb-color);
  border-radius: 3px;
  display: none;
}

@supports not selector(::-webkit-scrollbar) {
  .virtual-json-diff-list-container {
    scrollbar-color: var(--sb-thumb-color) var(--sb-track-color);
  }
}

/* MINIMAP IMPROVEMENTS */
.diff-viewer-container .minimap-overlay {
  position: absolute;
  top: 0;
  left: 0;
  width: 100%;
  display: flex;
  pointer-events: none;
  box-sizing: border-box;
}

/* Keep minimaps aligned with panes when the left review gutter is present */
.diff-viewer-container.review-mode .minimap-overlay {
  padding-left: var(--diff-review-gutter-width);
}

.diff-viewer-container .minimap-overlay .half {
  flex: 1;
  display: flex;
  align-items: center;
}

.diff-viewer-container .minimap-overlay .left-map-holder {
  justify-content: flex-end;
}

.diff-viewer-container .minimap-overlay .right-map-holder {
  justify-content: flex-end;
}

.diff-viewer-container .minimap-overlay .minimap-wrapper {
  opacity: 0.65;
  pointer-events: auto;
}

.diff-viewer-container .minimap-overlay .minimap-wrapper:hover {
  opacity: 0.85;
}

/* row container */
.json-diff-viewer.json-diff-viewer-theme-custom .grid-row .cell {
  padding: 0;
  vertical-align: unset;
  overflow: hidden;
  box-sizing: border-box;
}

/* line-number cell styling (mimic old td.line-number) */
.json-diff-viewer.json-diff-viewer-theme-custom .grid-row .line-number {
  background: unset;
  border-left: 0;
  border-bottom: none;
  color: var(--diff-line-number);
  padding: 2px;
  padding-right: 6px;
  text-align: right;
  width: 30px;
  overflow: hidden;
}

/* content cells (2nd and 4th column) */
.json-diff-viewer.json-diff-viewer-theme-custom .grid-row .cell:nth-child(2),
.json-diff-viewer.json-diff-viewer-theme-custom .grid-row .cell:nth-child(4) {
  width: auto;
  overflow-wrap: anywhere;
}

/* pre inside the cell */
.json-diff-viewer.json-diff-viewer-theme-custom .grid-row .cell pre {
  font-family:
    -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, "Helvetica Neue", Arial, "Noto Sans", sans-serif,
    "Apple Color Emoji", "Segoe UI Emoji", "Segoe UI Symbol", "Noto Color Emoji";
  overflow: hidden;
  margin: 0;
  padding-left: 4px;
  margin-right: 29px;
  font-size: 12px;
  line-height: var(--diff-row-height);
  white-space: pre-wrap;
  word-break: break-all;
  min-width: 0; /* important for flexbox/grid overflow */
}

/* collapsed button visuals */
.json-diff-viewer.json-diff-viewer-theme-custom .grid-row.collapsed-button {
  background-color: var(--diff-collapsed-row-bg);
}

.json-diff-viewer.json-diff-viewer-theme-custom .grid-row.collapsed-button .expand-button-container {
  display: flex;
  justify-content: center;
}

/* preserve hover */
.json-diff-viewer.json-diff-viewer-theme-custom .grid-row:hover {
  background: var(--diff-row-hover);
}

/* --- Review Mode & Keyboard Navigation Styles --- */
/* Scoped under .diff-viewer-container to avoid leaking into host apps */

.diff-viewer-container .json-diff-viewer.json-diff-viewer-theme-custom .grid-row.diff-change-active {
  background-color: var(--diff-review-active-bg);
}

.diff-viewer-container .json-diff-viewer.json-diff-viewer-theme-custom .grid-row.diff-change-active:hover {
  background-color: var(--diff-review-active-hover-bg);
}

.diff-viewer-container .json-diff-viewer.json-diff-viewer-theme-custom .grid-row.diff-row-accepted {
  background-color: var(--diff-review-accepted-bg);
}

.diff-viewer-container .json-diff-viewer.json-diff-viewer-theme-custom .grid-row.diff-row-accepted:hover {
  background-color: var(--diff-review-accepted-hover-bg);
}

.diff-viewer-container .json-diff-viewer.json-diff-viewer-theme-custom .grid-row.diff-row-rejected {
  background-color: var(--diff-review-rejected-bg);
  text-decoration: line-through;
  opacity: 0.65;
}

.diff-viewer-container .json-diff-viewer.json-diff-viewer-theme-custom .grid-row.diff-row-rejected:hover {
  background-color: var(--diff-review-rejected-hover-bg);
}

.diff-viewer-container .json-diff-viewer.json-diff-viewer-theme-custom .grid-row.diff-row-pending {
  /* Neutral default */
}

/* Left review gutter — kept away from center minimaps */
.diff-viewer-container .json-diff-viewer.json-diff-viewer-theme-custom .grid-row .cell.review-actions-cell {
  display: flex;
  align-items: center;
  justify-content: center;
  width: var(--diff-review-gutter-width);
  min-width: var(--diff-review-gutter-width);
  padding: 0 2px;
  overflow: visible;
  border-right: 1px solid var(--diff-review-gutter-border);
  background: var(--diff-review-gutter-bg);
  z-index: 2;
}

.diff-viewer-container .json-diff-viewer.json-diff-viewer-theme-custom .grid-row .cell.review-actions-cell.is-active {
  box-shadow: inset 3px 0 0 0 var(--diff-review-gutter-active-accent);
  background: var(--diff-review-gutter-active-bg);
}

.diff-viewer-container .json-diff-viewer.json-diff-viewer-theme-custom .grid-row .cell.review-actions-cell.has-actions {
  z-index: 3;
}

.diff-viewer-container .review-action-buttons {
  display: flex;
  flex-direction: row;
  gap: 2px;
  align-items: center;
  justify-content: center;
  padding: 1px;
  border-radius: 4px;
  background: var(--diff-review-buttons-bg);
  border: 1px solid var(--diff-review-buttons-border);
}

.diff-viewer-container .review-action-buttons[data-status="accepted"] {
  border-color: var(--diff-review-accepted-border);
}

.diff-viewer-container .review-action-buttons[data-status="rejected"] {
  border-color: var(--diff-review-rejected-border);
}

.diff-viewer-container .review-btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 16px;
  height: 16px;
  border-radius: 3px;
  border: none;
  background: transparent;
  color: var(--diff-review-btn-fg);
  cursor: pointer;
  padding: 0;
  transition:
    background-color 0.15s ease,
    color 0.15s ease,
    transform 0.15s ease;
}

.diff-viewer-container .review-btn.accept-btn {
  color: var(--diff-review-accept-fg);
}

.diff-viewer-container .review-btn.reject-btn {
  color: var(--diff-review-reject-fg);
}

.diff-viewer-container .review-btn:hover {
  transform: scale(1.08);
  color: var(--diff-review-btn-hover-fg);
}

.diff-viewer-container .review-btn:focus-visible {
  outline: 2px solid var(--diff-review-gutter-active-accent);
  outline-offset: 1px;
}

.diff-viewer-container .review-btn.accept-btn:hover,
.diff-viewer-container .review-btn.accept-btn.active {
  background-color: var(--diff-review-accept-active-bg);
  color: #fff;
}

.diff-viewer-container .review-btn.reject-btn:hover,
.diff-viewer-container .review-btn.reject-btn.active {
  background-color: var(--diff-review-reject-active-bg);
  color: #fff;
}
`);function o1(e){return e.type===`equal`&&e.text!==``}function s1(e,t,n=3){if(!Array.isArray(e)||!Array.isArray(t))throw TypeError(`Both segments and diff must be arrays`);let r=[];return e.forEach(((i,a)=>{if(i.isEqual){if(i.end-i.start<=2*n||i.isExpanded)for(let e=i.start;e<i.end;e++)r.push({...t[e],originalIndex:e});else{if(function(e,t,n){return e===0||t[e-1].end<n.start&&t[e-1].isEqual}(a,e,i))for(let e=i.start;e<Math.min(i.start+n,i.end);e++)r.push({...t[e],originalIndex:e});i.end-(i.start+n)>n&&r.push({type:`collapsed`,segmentIndex:a,originalIndex:r.length,level:0,text:``});for(let e=Math.max(i.end-n,i.start+n);e<i.end;e++)r.push({...t[e],originalIndex:e})}}else for(let e=i.start;e<i.end;e++)r.push({...t[e],originalIndex:e})})),r}var c1=[`default`,`github-dark`,`github-light`,`nord`,`tokyo-night`,`solarized-light`],l1=`#363743`,u1=`#4CAF50`,d1=`#F44336`,e0=`#FFC107`,t0=`#ffd700`,n0=`#ff4500`,r0=`#7B7B7B80`,i0=`#7B7B7Bcc`;function a0({canvasRef:e,containerRef:t,height:n,miniMapWidth:r,leftDiff:a,rightDiff:o,currentScrollTop:s,searchResults:c,currentMatchIndex:l,isDragging:u,totalLines:d,ROW_HEIGHT:f,viewportHeight:p,theme:m}){let[h,g]=i.useState(0);i.useEffect((()=>{g((e=>e+1))}),[m]);let _=i.useMemo((()=>{var e=t.current,n=e?.closest(`.diff-viewer-container`)??e;return{equal:Z(n,`--diff-minimap-equal`,l1),add:Z(n,`--diff-minimap-add`,u1),remove:Z(n,`--diff-minimap-remove`,d1),modify:Z(n,`--diff-minimap-modify`,e0),search:Z(n,`--diff-minimap-search`,t0),currentMatch:Z(n,`--diff-minimap-current-match`,n0),scroll:Z(n,`--diff-minimap-scroll`,r0),scrollHover:Z(n,`--diff-minimap-scroll-hover`,i0)}}),[m,h,t]),v=i.useCallback(((e,t,n,r,i)=>{if(t.type===`collapsed`)e.fillStyle=_.equal;else switch(t.type){case`equal`:e.fillStyle=_.equal;break;case`add`:e.fillStyle=_.add;break;case`remove`:e.fillStyle=_.remove;break;case`modify`:e.fillStyle=_.modify}e.fillRect(r,n,i,f)}),[f,_]),y=i.useMemo((()=>{let e=document.createElement(`canvas`);e.width=r,e.height=n;let t=e.getContext(`2d`);if(!t)return null;let i=n/d;return a.forEach(((e,n)=>{v(t,e,n*i,0,r/2)})),o.forEach(((e,n)=>{v(t,e,n*i,r/2,r/2)})),c.forEach((e=>{let n=e*i,a=Math.max(1,i);t.fillStyle=_.search,t.fillRect(0,n,r,a)})),e}),[a,o,c,n,d,r,v,_]),b=i.useCallback(((e,t)=>{if(!y)return;e.clearRect(0,0,r,n),e.drawImage(y,0,0);let i=s/(d*f)*n;if(e.fillStyle=t,e.fillRect(0,i,r,p),l>=0&&c[l]!==void 0){let t=n/d,i=c[l]*t,a=Math.max(1,t);e.fillStyle=_.currentMatch,e.fillRect(0,i,r,a)}}),[y,s,d,f,n,r,p,l,c,_]),x=i.useCallback((()=>{let n=e.current;if(!n)return;let r=n.getContext(`2d`);r&&(r.clearRect(0,0,n.width,n.height),u.current?(t.current&&(t.current.style.opacity=`0.85`),b(r,_.scrollHover)):(t.current&&(t.current.style.opacity=`0.65`),b(r,_.scroll)))}),[b,_,e,t,u]);return i.useEffect((()=>{x()}),[x]),{drawScrollBox:b,drawMinimap:x,scrollHoverColor:_.scrollHover}}var o0=({leftDiff:e,rightDiff:t,height:n,onScroll:a,miniMapWidth:o=20,currentScrollTop:s,searchResults:c=[],currentMatchIndex:l=-1,theme:u})=>{let d=i.useRef(null),f=i.useRef(null),p=i.useMemo((()=>o_()),[]),{totalLines:m,viewportHeight:h}=i.useMemo((()=>{let r=n/p,i=Math.max(e.length,t.length)||r;return{totalLines:i,viewportHeight:n*(1/(i/r))}}),[n,e.length,t.length]),{handleMouseDown:g,isDragging:_}=function({height:e,totalLines:t,viewportHeight:n,ROW_HEIGHT:r,onScroll:a,containerRef:o}){let s=i.useRef(!1),c=i.useCallback((e=>!Number.isNaN(e)&&Number.isFinite(e)),[]),l=i.useCallback((i=>(i-n/2)/e*t*r),[e,t,n,r]),u=i.useCallback((()=>{let n=t*r;return Math.max(0,n-e)}),[t,r,e]),d=i.useCallback(((e,t)=>{let r=e.clientY-t.top,i=u();if(e.clientY+n/2>t.bottom){let e=t.bottom-t.top-n/2,r=l(e);c(r)&&a(Math.min(i,Math.max(0,r)))}else{let e=l(r);c(e)&&a(Math.min(i,Math.max(0,e)))}}),[l,u,c,a,n]),f=i.useCallback((n=>{if(!s.current||!o.current||e<=0||t<=0)return;let r=o.current.getBoundingClientRect();d(n,r)}),[o,e,t,d]),p=i.useCallback((()=>{s.current=!1,window.removeEventListener(`mousemove`,f),window.removeEventListener(`mouseup`,p)}),[f]),m=i.useCallback((e=>{if(s.current=!0,window.addEventListener(`mousemove`,f),window.addEventListener(`mouseup`,p),!o.current)return;let t=o.current.getBoundingClientRect();d(e.nativeEvent,t)}),[f,p,o,d]);return i.useEffect((()=>{let e=()=>{s.current=!1};return window.addEventListener(`mouseup`,e),()=>window.removeEventListener(`mouseup`,e)}),[]),{handleMouseDown:m,isDragging:s}}({height:n||380,totalLines:m,viewportHeight:h,ROW_HEIGHT:p,onScroll:a,containerRef:f}),{drawMinimap:v,drawScrollBox:y,scrollHoverColor:b}=a0({canvasRef:d,containerRef:f,height:n||380,miniMapWidth:o||20,leftDiff:e,rightDiff:t,currentScrollTop:s,searchResults:c,currentMatchIndex:l,isDragging:_,totalLines:m,ROW_HEIGHT:p,viewportHeight:h,theme:u});i.useEffect((()=>{v()}),[v]);let x=i.useCallback((e=>{if(!f.current)return;let t=f.current.getBoundingClientRect(),r=e.clientY-t.top,i=s/(m*p)*n,a=r>i&&r<i+h;v();let o=d.current;if(o){let e=o.getContext(`2d`);if(!e)return;a&&y(e,b)}}),[n,m,h,s,v,y,b,p]);return r.jsx(`div`,{ref:f,className:`minimap-wrapper`,style:{width:o,height:n,position:`relative`,cursor:`pointer`},onMouseDown:g,onMouseMove:x,onMouseLeave:()=>{v()},children:r.jsx(`canvas`,{ref:d,width:o,height:n,style:{width:`100%`,height:`100%`}})})},s0=({stats:e})=>e.total===0?r.jsx(`div`,{className:`line-count-display`,children:r.jsx(`span`,{className:`line-count-item no-changes`,children:`No changes`})}):r.jsxs(`div`,{className:`line-count-display`,children:[r.jsxs(`div`,{className:`line-count-item-sub-holder`,children:[e.added>0&&r.jsxs(`span`,{className:`line-count-item added`,children:[`+`,e.added,` `,`added`]}),e.removed>0&&r.jsxs(`span`,{className:`line-count-item removed`,children:[`-`,e.removed,` `,`removed`]})]}),r.jsxs(`div`,{className:`line-count-item-sub-holder`,children:[e.modified>0&&r.jsxs(`span`,{className:`line-count-item modified`,children:[`~`,e.modified,` `,`modified`]}),r.jsxs(`span`,{className:`line-count-item total`,children:[e.total,` `,`total changes`]})]})]}),c0=({stats:e})=>{if(!e||typeof e!=`object`)return null;let{added:t=0,removed:n=0,modified:i=0,total:a=0}=e;return a===0?r.jsx(`div`,{className:`object-count-display`,children:r.jsx(`span`,{className:`object-count-item no-changes`,children:`No object changes`})}):r.jsxs(`div`,{className:`object-count-display`,children:[r.jsxs(`div`,{className:`object-count-item-sub-holder`,children:[t>0&&r.jsxs(`span`,{className:`object-count-item added`,children:[`+`,t,` `,`added objects`]}),n>0&&r.jsxs(`span`,{className:`object-count-item removed`,children:[`-`,n,` `,`removed objects`]})]}),r.jsxs(`div`,{className:`object-count-item-sub-holder`,children:[i>0&&r.jsxs(`span`,{className:`object-count-item modified`,children:[`~`,i,` `,`modified objects`]}),r.jsxs(`span`,{className:`object-count-item total`,children:[a,` `,`total object changes`]})]})]})},l0=()=>r.jsx(`svg`,{width:`1em`,height:`1em`,viewBox:`0 0 24 24`,fill:`none`,xmlns:`http://www.w3.org/2000/svg`,children:r.jsx(`path`,{d:`M15.7955 15.8111L21 21M18 10.5C18 14.6421 14.6421 18 10.5 18C6.35786 18 3 14.6421 3 10.5C3 6.35786 6.35786 3 10.5 3C14.6421 3 18 6.35786 18 10.5Z`,stroke:`currentColor`,strokeWidth:`2`,strokeLinecap:`round`,strokeLinejoin:`round`})}),u0=function({searchState:e,handleSearch:t,navigateMatch:n,hideSearch:i}){return i?null:r.jsxs(`div`,{className:`search-container`,children:[r.jsxs(`div`,{className:`search-input-container`,children:[r.jsx(`span`,{role:`img`,"aria-label":`search`,children:r.jsx(l0,{})}),r.jsx(`input`,{type:`text`,placeholder:`Search in JSON...`,value:e.term,onChange:e=>t(e.target.value)})]}),e.results.length>0&&r.jsxs(`div`,{className:`search-results`,children:[r.jsxs(`span`,{children:[e.currentIndex+1,` `,`of`,` `,e.results.length,` `,`matches`]}),r.jsx(`button`,{onClick:()=>n(`prev`),children:`Previous`}),r.jsx(`button`,{onClick:()=>n(`next`),children:`Next`})]})]})};function d0(){return(d0=Object.assign?Object.assign.bind():function(e){for(var t=1;t<arguments.length;t++){var n=arguments[t];for(var r in n)({}).hasOwnProperty.call(n,r)&&(e[r]=n[r])}return e}).apply(null,arguments)}function ev(e){if(e===void 0)throw ReferenceError(`this hasn't been initialised - super() hasn't been called`);return e}function tv(e,t){return tv=Object.setPrototypeOf?Object.setPrototypeOf.bind():function(e,t){return e.__proto__=t,e},tv(e,t)}var nv=Number.isNaN||function(e){return typeof e==`number`&&e!=e};function rv(e,t){if(e.length!==t.length)return!1;for(var n=0;n<e.length;n++)if(r=e[n],i=t[n],!(r===i||nv(r)&&nv(i)))return!1;var r,i;return!0}function iv(e,t){var n;t===void 0&&(t=rv);var r,i=[],a=!1;return function(){var o=[...arguments];return a&&n===this&&t(o,i)||(r=e.apply(this,o),a=!0,n=this,i=o),r}}var av=typeof performance==`object`&&typeof performance.now==`function`?function(){return performance.now()}:function(){return Date.now()};function ov(e){cancelAnimationFrame(e.id)}var sv=-1;function cv(e){if(e===void 0&&(e=!1),sv===-1||e){var t=document.createElement(`div`),n=t.style;n.width=`50px`,n.height=`50px`,n.overflow=`scroll`,document.body.appendChild(t),sv=t.offsetWidth-t.clientWidth,document.body.removeChild(t)}return sv}var lv=null;function uv(e){if(e===void 0&&(e=!1),lv===null||e){var t=document.createElement(`div`),n=t.style;n.width=`50px`,n.height=`50px`,n.overflow=`scroll`,n.direction=`rtl`;var r=document.createElement(`div`),i=r.style;return i.width=`100px`,i.height=`100px`,t.appendChild(r),document.body.appendChild(t),t.scrollLeft>0?lv=`positive-descending`:(t.scrollLeft=1,lv=t.scrollLeft===0?`negative`:`positive-ascending`),document.body.removeChild(t),lv}return lv}var dv=function(e,t){return e},ey=function(e,t){e.children,e.direction,e.height,e.layout,e.innerTagName,e.outerTagName,e.width,t.instance},ty=function(e,t,n){var r=e.itemSize,i=n.itemMetadataMap,a=n.lastMeasuredIndex;if(t>a){var o=0;if(a>=0){var s=i[a];o=s.offset+s.size}for(var c=a+1;c<=t;c++){var l=r(c);i[c]={offset:o,size:l},o+=l}n.lastMeasuredIndex=t}return i[t]},ny=function(e,t,n,r,i){for(;r<=n;){var a=r+Math.floor((n-r)/2),o=ty(e,a,t).offset;if(o===i)return a;o<i?r=a+1:o>i&&(n=a-1)}return r>0?r-1:0},ry=function(e,t,n,r){for(var i=e.itemCount,a=1;n<i&&ty(e,n,t).offset<r;)n+=a,a*=2;return ny(e,t,Math.min(n,i-1),Math.floor(n/2),r)},iy=function(e,t){var n=e.itemCount,r=t.itemMetadataMap,i=t.estimatedItemSize,a=t.lastMeasuredIndex,o=0;if(a>=n&&(a=n-1),a>=0){var s=r[a];o=s.offset+s.size}return o+(n-a-1)*i},ay=function(e){var t,n=e.getItemOffset,r=e.getEstimatedTotalSize,a=e.getItemSize,o=e.getOffsetForIndexAndAlignment,s=e.getStartIndexForOffset,c=e.getStopIndexForStartIndex,l=e.initInstanceProps,u=e.shouldResetStyleCacheOnItemSizeChange,d=e.validateProps;return t=function(e){var t,f;function p(t){var r;return(r=e.call(this,t)||this)._instanceProps=l(r.props,ev(r)),r._outerRef=void 0,r._resetIsScrollingTimeoutId=null,r.state={instance:ev(r),isScrolling:!1,scrollDirection:`forward`,scrollOffset:typeof r.props.initialScrollOffset==`number`?r.props.initialScrollOffset:0,scrollUpdateWasRequested:!1},r._callOnItemsRendered=void 0,r._callOnItemsRendered=iv((function(e,t,n,i){return r.props.onItemsRendered({overscanStartIndex:e,overscanStopIndex:t,visibleStartIndex:n,visibleStopIndex:i})})),r._callOnScroll=void 0,r._callOnScroll=iv((function(e,t,n){return r.props.onScroll({scrollDirection:e,scrollOffset:t,scrollUpdateWasRequested:n})})),r._getItemStyle=void 0,r._getItemStyle=function(e){var t,i=r.props,o=i.direction,s=i.itemSize,c=i.layout,l=r._getItemStyleCache(u&&s,u&&c,u&&o);if(l.hasOwnProperty(e))t=l[e];else{var d=n(r.props,e,r._instanceProps),f=a(r.props,e,r._instanceProps),p=o===`horizontal`||c===`horizontal`,m=o===`rtl`,h=p?d:0;l[e]=t={position:`absolute`,left:m?void 0:h,right:m?h:void 0,top:p?0:d,height:p?`100%`:f,width:p?f:`100%`}}return t},r._getItemStyleCache=void 0,r._getItemStyleCache=iv((function(e,t,n){return{}})),r._onScrollHorizontal=function(e){var t=e.currentTarget,n=t.clientWidth,i=t.scrollLeft,a=t.scrollWidth;r.setState((function(e){if(e.scrollOffset===i)return null;var t=r.props.direction,o=i;if(t===`rtl`)switch(uv()){case`negative`:o=-i;break;case`positive-descending`:o=a-n-i}return o=Math.max(0,Math.min(o,a-n)),{isScrolling:!0,scrollDirection:e.scrollOffset<o?`forward`:`backward`,scrollOffset:o,scrollUpdateWasRequested:!1}}),r._resetIsScrollingDebounced)},r._onScrollVertical=function(e){var t=e.currentTarget,n=t.clientHeight,i=t.scrollHeight,a=t.scrollTop;r.setState((function(e){if(e.scrollOffset===a)return null;var t=Math.max(0,Math.min(a,i-n));return{isScrolling:!0,scrollDirection:e.scrollOffset<t?`forward`:`backward`,scrollOffset:t,scrollUpdateWasRequested:!1}}),r._resetIsScrollingDebounced)},r._outerRefSetter=function(e){var t=r.props.outerRef;r._outerRef=e,typeof t==`function`?t(e):typeof t==`object`&&t&&t.hasOwnProperty(`current`)&&(t.current=e)},r._resetIsScrollingDebounced=function(){var e,t,n,i;r._resetIsScrollingTimeoutId!==null&&ov(r._resetIsScrollingTimeoutId),r._resetIsScrollingTimeoutId=(e=r._resetIsScrolling,t=150,n=av(),i={id:requestAnimationFrame((function r(){av()-n>=t?e.call(null):i.id=requestAnimationFrame(r)}))})},r._resetIsScrolling=function(){r._resetIsScrollingTimeoutId=null,r.setState({isScrolling:!1},(function(){r._getItemStyleCache(-1,null)}))},r}f=e,(t=p).prototype=Object.create(f.prototype),t.prototype.constructor=t,tv(t,f),p.getDerivedStateFromProps=function(e,t){return ey(e,t),d(e),null};var m=p.prototype;return m.scrollTo=function(e){e=Math.max(0,e),this.setState((function(t){return t.scrollOffset===e?null:{scrollDirection:t.scrollOffset<e?`forward`:`backward`,scrollOffset:e,scrollUpdateWasRequested:!0}}),this._resetIsScrollingDebounced)},m.scrollToItem=function(e,t){t===void 0&&(t=`auto`);var n=this.props,r=n.itemCount,i=n.layout,a=this.state.scrollOffset;e=Math.max(0,Math.min(e,r-1));var s=0;if(this._outerRef){var c=this._outerRef;s=i===`vertical`?c.scrollWidth>c.clientWidth?cv():0:c.scrollHeight>c.clientHeight?cv():0}this.scrollTo(o(this.props,e,t,a,this._instanceProps,s))},m.componentDidMount=function(){var e=this.props,t=e.direction,n=e.initialScrollOffset,r=e.layout;if(typeof n==`number`&&this._outerRef!=null){var i=this._outerRef;t===`horizontal`||r===`horizontal`?i.scrollLeft=n:i.scrollTop=n}this._callPropsCallbacks()},m.componentDidUpdate=function(){var e=this.props,t=e.direction,n=e.layout,r=this.state,i=r.scrollOffset;if(r.scrollUpdateWasRequested&&this._outerRef!=null){var a=this._outerRef;if(t===`horizontal`||n===`horizontal`){if(t===`rtl`)switch(uv()){case`negative`:a.scrollLeft=-i;break;case`positive-ascending`:a.scrollLeft=i;break;default:var o=a.clientWidth;a.scrollLeft=a.scrollWidth-o-i}else a.scrollLeft=i}else a.scrollTop=i}this._callPropsCallbacks()},m.componentWillUnmount=function(){this._resetIsScrollingTimeoutId!==null&&ov(this._resetIsScrollingTimeoutId)},m.render=function(){var e=this.props,t=e.children,n=e.className,a=e.direction,o=e.height,s=e.innerRef,c=e.innerElementType,l=e.innerTagName,u=e.itemCount,d=e.itemData,f=e.itemKey,p=f===void 0?dv:f,m=e.layout,h=e.outerElementType,g=e.outerTagName,_=e.style,v=e.useIsScrolling,y=e.width,b=this.state.isScrolling,x=a===`horizontal`||m===`horizontal`,S=x?this._onScrollHorizontal:this._onScrollVertical,C=this._getRangeToRender(),w=C[0],T=C[1],E=[];if(u>0)for(var D=w;D<=T;D++)E.push(i.createElement(t,{data:d,key:p(D,d),index:D,isScrolling:v?b:void 0,style:this._getItemStyle(D)}));var O=r(this.props,this._instanceProps);return i.createElement(h||g||`div`,{className:n,onScroll:S,ref:this._outerRefSetter,style:d0({position:`relative`,height:o,width:y,overflow:`auto`,WebkitOverflowScrolling:`touch`,willChange:`transform`,direction:a},_)},i.createElement(c||l||`div`,{children:E,ref:s,style:{height:x?`100%`:O,pointerEvents:b?`none`:void 0,width:x?O:`100%`}}))},m._callPropsCallbacks=function(){if(typeof this.props.onItemsRendered==`function`&&this.props.itemCount>0){var e=this._getRangeToRender(),t=e[0],n=e[1],r=e[2],i=e[3];this._callOnItemsRendered(t,n,r,i)}if(typeof this.props.onScroll==`function`){var a=this.state,o=a.scrollDirection,s=a.scrollOffset,c=a.scrollUpdateWasRequested;this._callOnScroll(o,s,c)}},m._getRangeToRender=function(){var e=this.props,t=e.itemCount,n=e.overscanCount,r=this.state,i=r.isScrolling,a=r.scrollDirection,o=r.scrollOffset;if(t===0)return[0,0,0,0];var l=s(this.props,o,this._instanceProps),u=c(this.props,l,o,this._instanceProps),d=i&&a!==`backward`?1:Math.max(1,n),f=i&&a!==`forward`?1:Math.max(1,n);return[Math.max(0,l-d),Math.max(0,Math.min(t-1,u+f)),l,u]},p}(i.PureComponent),t.defaultProps={direction:`ltr`,itemData:void 0,layout:`vertical`,overscanCount:2,useIsScrolling:!1},t}({getItemOffset:function(e,t,n){return ty(e,t,n).offset},getItemSize:function(e,t,n){return n.itemMetadataMap[t].size},getEstimatedTotalSize:iy,getOffsetForIndexAndAlignment:function(e,t,n,r,i,a){var o=e.direction,s=e.height,c=e.layout,l=e.width,u=o===`horizontal`||c===`horizontal`?l:s,d=ty(e,t,i),f=iy(e,i),p=Math.max(0,Math.min(f-u,d.offset)),m=Math.max(0,d.offset-u+d.size+a);switch(n===`smart`&&(n=r>=m-u&&r<=p+u?`auto`:`center`),n){case`start`:return p;case`end`:return m;case`center`:return Math.round(m+(p-m)/2);default:return r>=m&&r<=p?r:r<m?m:p}},getStartIndexForOffset:function(e,t,n){return function(e,t,n){var r=t.itemMetadataMap,i=t.lastMeasuredIndex;return(i>0?r[i].offset:0)>=n?ny(e,t,i,0,n):ry(e,t,Math.max(0,i),n)}(e,n,t)},getStopIndexForStartIndex:function(e,t,n,r){for(var i=e.direction,a=e.height,o=e.itemCount,s=e.layout,c=e.width,l=i===`horizontal`||s===`horizontal`?c:a,u=ty(e,t,r),d=n+l,f=u.offset+u.size,p=t;p<o-1&&f<d;)p++,f+=ty(e,p,r).size;return p},initInstanceProps:function(e,t){var n={itemMetadataMap:{},estimatedItemSize:e.estimatedItemSize||50,lastMeasuredIndex:-1};return t.resetAfterIndex=function(e,r){r===void 0&&(r=!0),n.lastMeasuredIndex=Math.min(n.lastMeasuredIndex,e-1),t._getItemStyleCache(-1),r&&t.forceUpdate()},n},shouldResetStyleCacheOnItemSizeChange:!1,validateProps:function(e){e.itemSize}});function oy(e){let t=window.getComputedStyle(e),n=Number.parseFloat(t.lineHeight),r=n;return Number.isNaN(n)&&(r=1.2*Number.parseFloat(t.fontSize)),Math.round(e.scrollHeight/r)}var $={};Object.defineProperty($,"__esModule",{value:!0}),$.calcSlices=$.applyPatch=$.calcPatch=dy=$.lcs=$.diff=$.diff_core=void 0;var sy=class{constructor(e){this.state=e,this.c=0,this.result={value:null,done:!1}}[Symbol.iterator](){return this}next(){let{state:e,result:t}=this;if(this.c>1)return t.done=!0,t.value=void 0,t;let n=function(e,t){let{b:n,eq:r,stack_base:i}=e,{i:a,N:o,j:s,M:c,Z:l,stack_top:u}=e;for(;;)switch(t){case 0:e:for(;o>0&&c>0;){n.fill(0,0,2*l);let e=o-c,t=o+c,d=1&t,f=a+o-1,p=s+c-1,m=(t+d)/2,h;t:for(let t=0;t<=m;t++){let m=2*Math.max(0,t-c)-t,g=t-2*Math.max(0,t-o);for(let f=m;f<=g;f+=2){let p=n[f-1-l*Math.floor((f-1)/l)],m=n[f+1-l*Math.floor((f+1)/l)],g=f===-t||f!==t&&p<m?m:p+1,_=g-f,v=g,y=_;for(;v<o&&y<c&&r(a+v,s+y);)v++,y++;if(n[f-l*Math.floor(f/l)]=v,d===1&&(h=e-f)>=1-t&&h<t&&v+n[l+h-l*Math.floor(h/l)]>=o){if(t>1||v!==g){i[u++]=a+v,i[u++]=o-v,i[u++]=s+y,i[u++]=c-y,o=g,c=_,l=2*(Math.min(o,c)+1);continue e}break t}}for(let _=m;_<=g;_+=2){let m=n[l+_-1-l*Math.floor((_-1)/l)],g=n[l+_+1-l*Math.floor((_+1)/l)],v=_===-t||_!==t&&m<g?g:m+1,y=v-_,b=v,x=y;for(;b<o&&x<c&&r(f-b,p-x);)b++,x++;if(n[l+_-l*Math.floor(_/l)]=b,d===0&&(h=e-_)>=-t&&h<=t&&b+n[h-l*Math.floor(h/l)]>=o){if(t>0||b!==v){i[u++]=a+o-v,i[u++]=v,i[u++]=s+c-y,i[u++]=y,o-=b,c-=x,l=2*(Math.min(o,c)+1);continue e}break t}}}if(o!==c){c>o?(a+=o,s+=o,c-=o,o=0):(a+=c,s+=c,o-=c,c=0);break}}if(o+c!==0){if(e.pxe===a||e.pye===s)e.pxe=a+o,e.pye=s+c;else{let t=e.pxs;if(e.oxs=e.pxs,e.oxe=e.pxe,e.oys=e.pys,e.oye=e.pye,e.pxs=a,e.pxe=a+o,e.pys=s,e.pye=s+c,t>=0)return e.i=a,e.N=o,e.j=s,e.M=c,e.Z=l,e.stack_top=u,1}}case 1:if(u===0)return 2;c=i[--u],s=i[--u],o=i[--u],a=i[--u],l=2*(Math.min(o,c)+1),t=0}}(e,this.c);return this.c=n,n===1?(t.value=[e.oxs,e.oxe,e.oys,e.oye],t):e.pxs>=0?(t.value=[e.pxs,e.pxe,e.pys,e.pye],t):(t.done=!0,t.value=void 0,t)}};function cy(e,t,n,r,i){let a=2*(Math.min(t,r)+1),o=t+r;return new sy({i:e,N:t,j:n,M:r,Z:a,b:new(o<256?Uint8Array:o<65536?Uint16Array:Uint32Array)(2*a),eq:i,pxs:-1,pxe:-1,pys:-1,pye:-1,oxs:-1,oxe:-1,oys:-1,oye:-1,stack_top:0,stack_base:[]})}function ly(e,t,n){let[r,i,a]=[0,e.length,t.length];if(typeof n==`function`){for(;r<i&&r<a&&n(r,r);)r++;if(r===i&&r===a)return[][Symbol.iterator]();for(;n(--i,--a)&&i>r&&a>r;);}else{for(;r<i&&r<a&&e[r]===t[r];)r++;if(r===i&&r===a)return[][Symbol.iterator]();for(;e[--i]===t[--a]&&i>r&&a>r;);n=(n,r)=>e[n]===t[r]}return cy(r,i+1-r,r,a+1-r,n)}$.diff_core=cy,$.diff=ly;var uy=class{constructor(e,t){this.diff=e,this.N=t,this.i=0,this.j=0}[Symbol.iterator](){return this}next(){let e=this.diff.next();if(e.done){let{i:t,j:n,N:r}=this;return t<r&&(e.done=!1,e.value=[t,n,r-t],this.i=r),e}let t=e.value,n=t[0],r=t[1],i=t[3],{i:a,j:o}=this;return a!==n&&(t.length--,t[0]=a,t[1]=o,t[2]=n-a),this.i=r,this.j=i,e}},dy=$.lcs=function(e,t,n){return new uy(ly(e,t,n),e.length)};function e2(e,t){let n=[],r=0;for(let i of e)n.push(r),r+=i.length+t;return n.push(r-t),n}function t2(e){return e.filter((e=>e.end>e.start))}function n2(e,t,n){if(!t||typeof t!=`string`)return[{token:`plain`,start:n,end:n}];if(!e)return[{token:`plain`,start:n,end:t.length+n}];if(t===`undefined`||t===`Infinity`||t===`-Infinity`||t===`NaN`||/^\d+n$/i.test(t)||t.startsWith(`Symbol(`)||t.startsWith(`function`)||t.startsWith(`(`))return[{token:`invalid`,start:n,end:t.length+n}];if(!Number.isNaN(Number(t)))return[{token:`number`,start:n,end:t.length+n}];if(t===`true`||t===`false`)return[{token:`boolean`,start:n,end:t.length+n}];if(t===`null`)return[{token:`null`,start:n,end:t.length+n}];if(t.startsWith(`"`)){if(t.endsWith(`: [`)||t.endsWith(`: {`))return[{token:`key`,start:n,end:t.length-3+n},{token:`punctuation`,start:t.length-3,end:t.length-2+n},{token:`plain`,start:t.length-2,end:t.length-1+n},{token:`punctuation`,start:t.length-1,end:t.length+n}];let r=1;for(;r<t.length&&t[r]!==`"`;)t[r]===`\\`&&++r,++r;return r===t.length-1?[{token:`string`,start:n,end:t.length+n}]:[{token:`key`,start:n,end:r+1+n},{token:`punctuation`,start:r+1,end:r+2+n},{token:`plain`,start:r+2,end:r+3+n},...n2(e,t.substring(r+3),n+r+3)]}return t===`{`||t===`}`||t===`[`||t===`]`?[{token:`punctuation`,start:n,end:t.length+n}]:[{token:`plain`,start:n,end:t.length+n}]}$.calcPatch=function*(e,t,n){let r=ArrayBuffer.isView(e)?Uint8Array.prototype.subarray:e.slice;for(let i of ly(e,t,n))i[2]=r.call(t,i[2],i[3]),yield i},$.applyPatch=function*(e,t){let n=0,r=ArrayBuffer.isView(e)?Uint8Array.prototype.subarray:e.slice;for(let[i,a,o]of t)n<i&&(yield r.call(e,n,i)),o.length>0&&(yield o),n=a;n<e.length&&(yield r.call(e,n))},$.calcSlices=function*(e,t,n){let r=0,i=ArrayBuffer.isView(e)?Uint8Array.prototype.subarray:e.slice;for(let[a,o,s,c]of ly(e,t,n))r<a&&(yield[0,i.call(e,r,a)]),a<o&&(yield[-1,i.call(e,a,o)]),s<c&&(yield[1,i.call(t,s,c)]),r=o;r<e.length&&(yield[0,e.slice(r)])};var r2=({index:e,style:t,data:n})=>{let{onExpand:a,inlineDiffOptions:o,leftDiff:s,rightDiff:c,reviewMode:l,reviewStates:u,changeBlocks:d,activeChangeIndex:f,onAccept:p,onReject:m,reviewClassNames:h}=n,g=s[e],_=c[e],v={...t,display:`grid`,gridTemplateColumns:l?`var(--diff-review-gutter-width) 30px 1fr 30px 1fr`:`30px 1fr 30px 1fr`};if(Q(g)||Q(_)){let t=s[e],n=i.useCallback((e=>{Q(e)&&a(e.segmentIndex)}),[a]);return r.jsxs(`div`,{className:`grid-row collapsed-button`,style:v,role:`row`,"data-index":e,children:[l&&r.jsx(`div`,{className:`cell review-actions-cell`}),r.jsx(`div`,{className:`cell line-number`}),r.jsx(`div`,{className:`cell`,children:r.jsx(`span`,{className:`expand-button-container`,children:r.jsx(`button`,{onClick:()=>n(t),className:`text-blue-500 underline`,children:`Show Hidden Lines`})})}),r.jsx(`div`,{className:`cell line-number`}),r.jsx(`div`,{className:`cell`,children:r.jsx(`span`,{className:`expand-button-container`,children:r.jsx(`button`,{onClick:()=>n(t),className:`text-blue-500 underline`,children:`Show Hidden Lines`})})})]})}let y=g.originalIndex,b=d?.find((e=>y>=e.startIndex&&y<=e.endIndex)),x=b?u?.[b.id]||`pending`:null,S=b&&d&&f!==void 0&&d[f]?.id===b.id,C=!!(l&&b&&y===b.startIndex),[w,T]=g.type===`modify`&&_.type===`modify`?function(e,t,n){let r=[],i=[],a=0,o=0;if(n.mode===`word`){let s=n.wordSeparator||` `,c=e.split(s),l=t.split(s),u=[...dy(c,l)],d=s.length,f=e2(c,d),p=e2(l,d);for(let[e,t,n]of u)e>a&&r.push({type:`remove`,start:f[a],end:f[e]}),t>o&&i.push({type:`add`,start:p[o],end:p[t]}),a=e+n,o=t+n,r.push({start:f[e],end:f[a]}),i.push({start:p[t],end:p[o]});return e.length>a&&r.push({type:`remove`,start:f[a],end:e.length}),t.length>o&&i.push({type:`add`,start:p[o],end:t.length}),r=t2(r),i=t2(i),[r,i]}let s=dy(e,t);for(let[e,t,n]of s)e>a&&r.push({type:`remove`,start:a,end:e}),t>o&&i.push({type:`add`,start:o,end:t}),a=e+n,o=t+n,r.push({start:e,end:a}),i.push({start:t,end:o});return e.length>a&&r.push({type:`remove`,start:a,end:e.length}),t.length>o&&i.push({type:`add`,start:o,end:t.length}),r=t2(r),i=t2(i),[r,i]}(g.text||``,_.text||``,o??{mode:`char`}):[[],[]],E=n2(!0,g.text||``,0),D=n2(!0,_.text||``,0),O=n_(E,w),k=n_(D,T),A=(e,t,n)=>e&&typeof e==`string`?r.jsxs(r.Fragment,{children:[t.map(((t,n)=>{let i=e.slice(t.start,t.end),a=[t.type?`inline-diff-${t.type}`:``,t.token?`token ${t.token}`:``].filter(Boolean).join(` `);return r.jsx(`span`,{className:a,children:i},`${n}-${t.type}-${i}`)})),n&&r.jsx(`span`,{className:`token punctuation`,children:`,`})]}):r.jsx(`span`,{className:`token plain`}),j=[`grid-row`,x?`diff-row-${x}`:``,x&&h?.[x]?h[x]:``,S?`diff-change-active`:``].filter(Boolean).join(` `);return r.jsxs(`div`,{className:j,style:v,role:`row`,"data-index":e,children:[l&&r.jsx(`div`,{className:`cell review-actions-cell${C?` has-actions`:``}${S?` is-active`:``}`,role:`cell`,children:C&&b&&r.jsxs(`div`,{className:`review-action-buttons`,"data-status":x||`pending`,children:[r.jsx(`button`,{type:`button`,className:`review-btn accept-btn `+(x===`accepted`?`active`:``),onClick:()=>p?.(b.id),title:`Accept change`,"aria-label":`Accept change`,children:r.jsx(`svg`,{width:`10`,height:`10`,viewBox:`0 0 24 24`,fill:`none`,stroke:`currentColor`,strokeWidth:`3`,strokeLinecap:`round`,strokeLinejoin:`round`,children:r.jsx(`polyline`,{points:`20 6 9 17 4 12`})})}),r.jsx(`button`,{type:`button`,className:`review-btn reject-btn `+(x===`rejected`?`active`:``),onClick:()=>m?.(b.id),title:`Reject change`,"aria-label":`Reject change`,children:r.jsxs(`svg`,{width:`10`,height:`10`,viewBox:`0 0 24 24`,fill:`none`,stroke:`currentColor`,strokeWidth:`3`,strokeLinecap:`round`,strokeLinejoin:`round`,children:[r.jsx(`line`,{x1:`18`,y1:`6`,x2:`6`,y2:`18`}),r.jsx(`line`,{x1:`6`,y1:`6`,x2:`18`,y2:`18`})]})})]})}),r.jsx(`div`,{className:`cell line-${g.type} line-number`,role:`cell`,children:g.lineNumber}),r.jsx(`div`,{className:`cell line-${g.type} ${s_(g)}`,role:`cell`,children:r.jsxs(`pre`,{children:[g.text&&` `.repeat(5*g.level),A(g.text||``,O,g.comma)]})}),r.jsx(`div`,{className:`cell line-${_.type} line-number`,role:`cell`,children:_.lineNumber}),r.jsx(`div`,{className:`cell line-${_.type} ${s_(_)}`,role:`cell`,children:r.jsxs(`pre`,{children:[_.text&&` `.repeat(5*_.level),A(_.text||``,k,_.comma)]})})]})},i2=ay,a2=({leftDiff:e,rightDiff:t,listRef:n,height:a,inlineDiffOptions:o,className:s,setScrollTop:c,onExpand:l,overScanCount:u=10,viewerRef:d,listContainerRef:f,reviewMode:p,reviewStates:m,changeBlocks:h,activeChangeIndex:g,onAccept:_,onReject:v,reviewClassNames:y})=>{let b=i.useMemo((()=>({leftDiff:e,rightDiff:t,onExpand:l,inlineDiffOptions:o,reviewMode:p,reviewStates:m,changeBlocks:h,activeChangeIndex:g,onAccept:_,onReject:v,reviewClassNames:y})),[e,t,l,o,p,m,h,g,_,v,y]),x=[`json-diff-viewer`,`json-diff-viewer-theme-custom`,s].filter(Boolean).join(` `),S=i.useMemo((()=>o_()),[]),[C,w]=i.useState(0),T=i.useRef(null),E=function(e,t,n){let[r,a]=i.useState([]),o=i.useRef(r);o.current=r;let s=i.useRef(null),c=i.useCallback((()=>{if(!t?.current)return;let e=t.current.querySelectorAll(`.grid-row`);if(e.length===0)return;let n=[...o.current],r=!1;e.forEach((e=>{let t=e.getAttribute(`data-index`);if(t===null)return;let i=Number.parseInt(t,10);if(Number.isNaN(i))return;let a=e.querySelectorAll(`pre`);if(a.length<2)return;let o=Math.max(oy(a[0]),oy(a[1]),1);n[i]!==o&&(n[i]=o,r=!0)})),r&&(o.current=n,a(n))}),[t]),l=i.useCallback((()=>{s.current!=null&&cancelAnimationFrame(s.current),s.current=requestAnimationFrame((()=>{s.current=null,c()}))}),[c]);return i.useLayoutEffect((()=>{o.current=[],a([])}),[e]),i.useLayoutEffect((()=>(l(),()=>{s.current!=null&&cancelAnimationFrame(s.current)})),[e,l,n]),i.useLayoutEffect((()=>(window.addEventListener(`resize`,l),()=>window.removeEventListener(`resize`,l))),[l]),r}(e,d,`${p}:${C}`),D=i.useCallback((t=>Q(e[t])?20:(E[t]??1)*S),[e,E]);return i.useEffect((()=>{n.current?.resetAfterIndex(0,!0)}),[E]),i.useEffect((()=>()=>{T.current!=null&&cancelAnimationFrame(T.current)}),[]),r.jsx(`div`,{className:x,ref:d,children:r.jsx(i2,{height:a,width:`100%`,style:{alignItems:`start`},outerRef:f,ref:n,className:`virtual-json-diff-list-container`,itemCount:Math.max(e.length,t.length),itemSize:D,overscanCount:u,itemData:b,onScroll:({scrollOffset:e})=>{c(e),T.current!=null&&cancelAnimationFrame(T.current),T.current=requestAnimationFrame((()=>{T.current=null,w((e=>e+1))}))},children:r2})})},o2=i.forwardRef((({oldValue:e,newValue:t,height:n,searchTerm:a,leftTitle:o,rightTitle:s,hideSearch:c,customDiffer:l,getDiffData:u,showSingleMinimap:d,onSearchMatch:f,differOptions:p,className:m,theme:h,miniMapWidth:g,inlineDiffOptions:_,overScanCount:v,showLineCount:y=!1,showObjectCountStats:b=!1,comparisonOptions:x,reviewMode:S=!1,reviewGroupingMode:C=`semantic`,onAcceptChange:w,onRejectChange:T,onReviewChange:E,reviewClassNames:D},O)=>{let k=i.useRef(null),A=i.useRef(null),j=i.useRef(null),ee=i.useRef(null),te=i.useRef(null),ne=l??i.useMemo((()=>new ug({detectCircular:!0,maxDepth:20,showModifications:!0,arrayDiffMethod:`lcs`,preserveKeyOrder:`before`,...p})),[p]),M=i.useMemo((()=>{if(!e||!t)return[[],[]];let n=x?e1(e,x):e,r=x?e1(t,x):t;return ne.diff(n,r)}),[e,t,ne,x]),re=i.useMemo((()=>!M||M[0].length===0&&M[1].length===0?{added:0,removed:0,modified:0,total:0}:function(e){let[t,n]=e,r=0,i=0,a=0;for(let e of t)e.type===`remove`?i++:e.type===`modify`&&a++;for(let e of n)e.type===`add`&&r++;return{added:r,removed:i,modified:a,total:r+i+a}}(M)),[M]),ie=i.useMemo((()=>{if(!p?.arrayDiffMethod||p.arrayDiffMethod!==`compare-key`||!p.compareKey)return{added:0,removed:0,modified:0,total:0};try{return a1(e,t,p.compareKey)}catch(e){return console.warn(`Error calculating object count stats:`,e),{added:0,removed:0,modified:0,total:0}}}),[e,t,p]),[ae,oe]=i.useState(0),[N,se]=i.useState([]),[P,F]=M,[I,ce]=i.useState([]),[le,ue]=i.useState([]);i.useEffect((()=>{let e=function(e,t=3){if(!Array.isArray(e))throw TypeError(`Diff input must be an array`);let n=[],r=0;if(r<e.length&&o1(e[r])){let i=Math.min(r+t,e.length);for(;i<e.length&&o1(e[i]);)i++;n.push({start:r,end:i,isEqual:!0}),r=i}for(;r<e.length;)if(o1(e[r])){let t=r;for(;t<e.length&&o1(e[t]);)t++;n.push({start:r,end:t,isEqual:!0}),r=t}else{let i=Math.max(0,r-t),a=Math.min(e.length,r+1+t);i<r&&(n.length===0||n[n.length-1].end<=i)&&n.push({start:i,end:r,isEqual:!0}),n.push({start:r,end:r+1,isEqual:!1}),r+1<a&&n.push({start:r+1,end:a,isEqual:!0}),r=a}return n}(P);se(e)}),[P]);let{searchState:L,handleSearch:de,navigateMatch:et}=l_(I,a,(e=>{k.current?.scrollToItem(e,`center`),f?.(e)}),ee,te),tt=i.useCallback((e=>se((t=>r_(t,e)))),[]),nt=i.useCallback((()=>se((e=>i_(e)))),[]),rt=i.useMemo((()=>N.some((e=>e.isEqual&&e.isExpanded))),[N]),R=h&&c1.includes(h)?h:`default`,it={leftDiff:I,rightDiff:le,height:n,miniMapWidth:g,currentScrollTop:ae,searchResults:L.results,currentMatchIndex:L.currentIndex,onScroll:e=>k.current?.scrollTo(e),theme:R};i.useEffect((()=>{let e=s1(N,P),t=s1(N,F);ce(e),ue(t)}),[N,P,F]),i.useEffect((()=>{A.current=u}),[u]),i.useEffect((()=>{if(!A.current)return;let e=[P,F],t=function(e){let t=5381;for(let n of e)for(let e of n){let n=e.text;for(let e=0;e<n.length;e++)t=(t<<5)+t+n.charCodeAt(e);let r=e.type;for(let e=0;e<r.length;e++)t=(t<<5)+t+r.charCodeAt(e)}return t>>>0}(e);j.current!==t&&(j.current=t,A.current(e))}),[P,F]);let at=i.useRef(null),ot=i.useCallback((e=>{let t=-1;for(let n=0;n<N.length;n++){let r=N[n];if(r.isEqual&&!r.isExpanded&&e>=r.start&&e<r.end){t=n;break}}if(t!==-1)at.current=e,se((e=>r_(e,t)));else{let t=I.findIndex((t=>!Q(t)&&t.originalIndex===e));t!==-1&&k.current?.scrollToItem(t,`center`)}}),[N,I]);i.useEffect((()=>{if(at.current!==null){let e=at.current,t=I.findIndex((t=>!Q(t)&&t.originalIndex===e));t!==-1&&(k.current?.scrollToItem(t,`center`),at.current=null)}}),[I]);let{reviewStates:st,changeBlocks:ct,activeChangeIndex:lt,handleAccept:ut,handleReject:dt,nextChange:en,previousChange:z,scrollToChange:tn,scrollToPath:nn,expandPath:rn,collapsePath:an,expandAll:on,collapseAll:sn,getCurrentChange:B,acceptAll:cn,rejectAll:ln}=a_({rawLeftDiff:P,rawRightDiff:F,oldValue:e,newValue:t,reviewMode:S,reviewGroupingMode:C,onAcceptChange:w,onRejectChange:T,onReviewChange:E,scrollToRawIndex:ot,segments:N,setSegments:se});i.useImperativeHandle(O,(()=>({nextChange:en,previousChange:z,scrollToChange:tn,scrollToPath:nn,expandPath:rn,collapsePath:an,expandAll:on,collapseAll:sn,getCurrentChange:B,acceptAll:cn,rejectAll:ln})),[en,z,tn,nn,rn,an,on,sn,B,cn,ln]);let un=i.useCallback((e=>{if(e.key===`ArrowDown`||e.key===`j`)e.preventDefault(),en();else if(e.key===`ArrowUp`||e.key===`k`)e.preventDefault(),z();else if(S){if(e.key===`Enter`||e.key===`a`){e.preventDefault();let t=B();t&&ut(t.id)}else if(e.key===`Escape`||e.key===`r`){e.preventDefault();let t=B();t&&dt(t.id)}}}),[en,z,S,ut,dt,B]);return r.jsxs(`div`,{className:`diff-viewer-container${S?` review-mode`:``}${m?` ${m}`:``}`,"data-theme":R,tabIndex:0,onKeyDown:un,style:{outline:`none`},children:[r.jsxs(`div`,{className:`json-diff-header`,children:[r.jsx(u0,{handleSearch:de,navigateMatch:et,searchState:L,hideSearch:c}),r.jsxs(`div`,{className:`json-diff-title-container`,children:[r.jsx(`div`,{children:r.jsx(`span`,{children:o})}),r.jsx(`div`,{children:r.jsx(`span`,{children:s})})]}),y&&r.jsx(s0,{stats:re}),b&&p?.arrayDiffMethod===`compare-key`&&p?.compareKey&&r.jsx(c0,{stats:ie})]}),r.jsxs(`div`,{style:{display:`flex`,gap:`8px`,position:`relative`},children:[r.jsx(a2,{listRef:k,leftDiff:I,rightDiff:le,height:n,overScanCount:v,setScrollTop:oe,onExpand:tt,className:`virtual-json-diff-list-container`,inlineDiffOptions:_,viewerRef:ee,listContainerRef:te,reviewMode:S,reviewStates:st,changeBlocks:ct,activeChangeIndex:lt,onAccept:ut,onReject:dt,reviewClassNames:D}),r.jsxs(`div`,{className:`minimap-overlay`,children:[r.jsx(`div`,{className:`half left-map-holder`,children:!d&&r.jsx(o0,{...it})}),r.jsx(`div`,{className:`half right-map-holder`,children:r.jsx(o0,{...it})})]})]}),rt&&r.jsx(`div`,{className:`hide-all-button`,children:r.jsx(`button`,{onClick:nt,children:`Hide All Expanded Lines`})})]})}));export{o2 as VirtualDiffViewer};