/* Reasons for the Seasons v2: the one place every number comes from. The page and the tests both read this file.
   Same Earth and Sun math as v1.2, which ran on the live site: tilt 23.4 degrees, an orbit that is almost a circle, closest in early January. */
(function(root){
"use strict";
const R=Math.PI/180, ECC=0.0167, MILES=92.96, TILT=23.4, LP=282.94*R;
const CITIES={chicago:{name:"Chicago",lat:41.88,lon:-87.63},sydney:{name:"Sydney",lat:-33.87,lon:151.21},singapore:{name:"Singapore",lat:1.35,lon:103.82},buenos:{name:"Buenos Aires",lat:-34.6,lon:-58.38}};
// day 1 is January 1. Days past 365 run into the next year.
function orbit(day){const M=2*Math.PI*(day-3)/365.25,nu=M+2*ECC*Math.sin(M)+1.25*ECC*ECC*Math.sin(2*M);return{miles:MILES*(1-ECC*ECC)/(1+ECC*Math.cos(nu)),lam:nu+LP};}
function dayAt(lam){let nu=lam-LP;nu=Math.atan2(Math.sin(nu),Math.cos(nu));return 3+(nu-2*ECC*Math.sin(nu))*365.25/(2*Math.PI);}
// what the Sun does in one city: how high at noon, and how many hours it's up
function sky(lat,day,tilt){const o=orbit(day),dec=Math.asin(Math.sin(tilt*R)*Math.sin(o.lam)),p=lat*R,c=(Math.sin(-0.833*R)-Math.sin(p)*Math.sin(dec))/(Math.cos(p)*Math.cos(dec));
  return{high:Math.max(0,90-Math.abs(lat-dec/R)),hours:c>=1?0:c<=-1?24:2*Math.acos(c)/R/15};}
const LEN=[31,28,31,30,31,30,31,31,30,31,30,31],MON=["January","February","March","April","May","June","July","August","September","October","November","December"];
function date(day){let d=((Math.round(day)-1)%365+365)%365+1,m=0;while(d>LEN[m]){d-=LEN[m];m++;}return{month:MON[m],d};}
const hm=h=>{const t=Math.round(h*60);return Math.floor(t/60)+" h "+(t%60)+" min";};
// CLOSEST is how near Earth gets, in millions of miles. GOAL is the summer day a student is asked to give Chicago.
const M={TILT,JUNE:172,DEC:355,CLOSEST:MILES*(1-ECC),GOAL:17,CITIES,orbit,dayAt,sky,date,hm};
if(typeof module!=="undefined")module.exports=M;else root.SUN=M;
})(this);
