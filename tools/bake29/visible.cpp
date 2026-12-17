// Orthographic visibility from campus footpaths and oblique aerial angles.
// Scores select receivers only. Geometry is never removed from the game.
#include <vector>
#include <cmath>
#include <algorithm>
#include <cstdio>
struct Point{float x,y,z;};
static float dot(Point a,Point b){return a.x*b.x+a.y*b.y+a.z*b.z;}
#ifdef _WIN32
#include <io.h>
#include <fcntl.h>
#endif
int main(){
#ifdef _WIN32
 _setmode(_fileno(stdin), _O_BINARY);
 _setmode(_fileno(stdout), _O_BINARY);
#endif
 int n,k;
 if(fread(&n,4,1,stdin)!=1||fread(&k,4,1,stdin)!=1||n<1||k<1)return 1;
 std::vector<Point> p(n*3);
 if(fread(p.data(),12,n*3,stdin)!=size_t(3*n))return 2;
 constexpr int W=1024;
 std::vector<float> depth(W*W),score(n*2);
 std::vector<int> which(W*W);
 for(int cam=0;cam<k;cam++){
   float a[7];
   if(fread(a,4,7,stdin)!=7)return 3;
   const float az=a[3],el=a[4],s=W/a[5],c=cos(az),d=sin(az),e=cos(el),h=sin(el);
   const Point X{-d,c,0},Y{-c*h,-d*h,e},Z{c*e,d*e,h},center{a[0],a[1],a[2]};
   std::fill(depth.begin(),depth.end(),-1e6f);
   std::fill(which.begin(),which.end(),-1);
   for(int i=0;i<n;i++){
     float x[3],y[3],z[3];
     for(int j=0;j<3;j++){
       Point q=p[i*3+j];
       x[j]=W/2+(dot(q,X)-dot(center,X))*s;
       y[j]=W/2+(dot(q,Y)-dot(center,Y))*s;
       z[j]=dot(q,Z)-dot(center,Z);
     }
     float g=x[1]-x[0],f=x[2]-x[0],u=y[1]-y[0],v=y[2]-y[0],det=g*v-f*u;
     if(fabs(det)<.02f)continue;
     int l=std::max(0,int(std::min({x[0],x[1],x[2]}))),r=std::min(W-1,int(std::max({x[0],x[1],x[2]})));
     int b=std::max(0,int(std::min({y[0],y[1],y[2]}))),t=std::min(W-1,int(std::max({y[0],y[1],y[2]})));
     for(int yy=b;yy<=t;yy++)for(int xx=l;xx<=r;xx++){
       float dx=xx+.5f-x[0],dy=yy+.5f-y[0],m=(dx*v-dy*f)/det,j=(dy*g-dx*u)/det;
       if(j<0||m<0||m+j>1)continue;
       float w=z[0]+m*(z[1]-z[0])+j*(z[2]-z[0]);
       int pos=yy*W+xx;
       if(w>depth[pos]){depth[pos]=w;which[pos]=2*i+(det<0);}
     }
   }
   for(auto idx:which)if(idx>=0)score[idx]+=a[6];
 }
 return fwrite(score.data(),4,n*2,stdout)!=size_t(2*n);
}
