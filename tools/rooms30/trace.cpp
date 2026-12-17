// CPU room occlusion, metre units, cosine-weighted hemisphere samples.
// Build a small AABB tree per room; only hits inside 1.20 m matter here.
#include <cmath>
#include <vector>
#include <algorithm>
#include <cstdint>
#include <fstream>
#include <omp.h>
using namespace std;
struct V{
    float x,y,z;
    float axis(int i) const { return i==0?x:i==1?y:z; }
    V operator+(V b) const {return {x+b.x,y+b.y,z+b.z};}
    V operator-(V b) const {return {x-b.x,y-b.y,z-b.z};}
    V operator*(float k) const {return {x*k,y*k,z*k};}
    V cross(V b) const {return {y*b.z-z*b.y,z*b.x-x*b.z,x*b.y-y*b.x};}
    float dot(V b) const {return x*b.x+y*b.y+z*b.z;}
    V unit() const {return *this*(1.f/sqrtf(dot(*this)));}
};
struct Vertex {V p,n,color;float mat,u,v;};
struct Rect {int start,x,y,w,h;};
struct Face {V p,u,v; V center()const{return p+(u+v)*(1.f/3.f);} };
struct Bounds{
    V lo{100,100,100},hi{-100,-100,-100};
    void include(V p){
        lo={min(p.x,lo.x),min(p.y,lo.y),min(p.z,lo.z)};
        hi={max(p.x,hi.x),max(p.y,hi.y),max(p.z,hi.z)};
    }
    bool intersects(V p,V inv,float far)const {
        V a=lo-p,b=hi-p;
        float x=a.x*inv.x,X=b.x*inv.x,y=a.y*inv.y,Y=b.y*inv.y,z=a.z*inv.z,Z=b.z*inv.z;
        return max(max(0.f,min(x,X)),max(min(y,Y),min(z,Z)))<=min(min(far,max(x,X)),min(max(y,Y),max(z,Z)));
    }
};
struct Node{Bounds bounds;int lo,hi;};
vector<Node> nodes;
vector<Face> triangles;
int split(int first,int end){
    Bounds b,c;
    for(int i=first;i<end;i++){
        auto &f=triangles[i];
        b.include(f.p);b.include(f.p+f.u);b.include(f.p+f.v);c.include(f.center());
    }
    int id=nodes.size();
    nodes.push_back({b,first,end});
    if(end-first>6){
        V d=c.hi-c.lo;
        int axis=d.x>d.y?0:1;
        if(d.axis(axis)<d.z)axis=2;
        int mid=(first+end)/2;
        auto start=triangles.begin();
        nth_element(start+first,start+mid,start+end,[axis](auto &a,auto &b){return a.center().axis(axis)<b.center().axis(axis);});
        int left=split(first,mid),right=split(mid,end);
        nodes[id].lo=-left;nodes[id].hi=right;
    }
    return id;
}
float trace(V p,V d){
    auto inv=[](float x){return abs(x)<1e-9f?1e9f:1.f/x;};
    V q={inv(d.x),inv(d.y),inv(d.z)};
    float depth=1.2f;
    int pending[48]={},n=1;
    while(n){
        auto &node=nodes[pending[--n]];
        if(!node.bounds.intersects(p,q,depth))continue;
        if(node.lo<0){
            pending[n++]=-node.lo;pending[n++]=node.hi;
            continue;
        }
        for(int i=node.lo;i<node.hi;i++){
            auto &f=triangles[i];
            V h=d.cross(f.v);
            float det=f.u.dot(h);
            if(abs(det)<1e-9f)continue;
            V t=p-f.p;
            float u=t.dot(h)/det;
            if(u<0||u>1)continue;
            V e=t.cross(f.u);
            float v=d.dot(e)/det;
            if(v<0||u+v>1)continue;
            float r=f.v.dot(e)/det;
            if(r>.001f&&r<depth)depth=r;
            if(depth<.01f)return 1.f;
        }
    }
    auto falloff=[](float t){t=min(1.f,t);return 1.f-t*t*(3.f-2.f*t);};
    return .45f*falloff(depth/.24f)+.55f*falloff(depth/1.2f);
}
int main(){
    omp_set_num_threads(2);
    ifstream f("mesh.bin",ios::binary);
    int counts[3]={};
    f.read((char*)counts,sizeof(counts));
    vector<Vertex> verts(counts[0]);
    vector<int> ix(counts[1]);
    vector<Rect> rects(counts[2]);
    f.read((char*)verts.data(),verts.size()*sizeof(Vertex));
    f.read((char*)ix.data(),ix.size()*sizeof(int));
    f.read((char*)rects.data(),rects.size()*sizeof(Rect));
    if(!f||ix.size()%3)return 1;
    for(int i=0;i<(int)ix.size();i+=3){
        auto &v=verts[ix[i]];
        if(v.mat==8)continue; // Animated search marker
        triangles.push_back({v.p,verts[ix[i+1]].p-v.p,verts[ix[i+2]].p-v.p});
    }
    split(0,triangles.size());
    const int samples=24,S=1024;
    vector<uint8_t> map(S*S);
    vector<V> rays;
    for(int i=0;i<samples;i++){
        float t=(i+.5f)/samples,a=i*2.39996323f;
        rays.push_back({sqrtf(t)*cosf(a),sqrtf(t)*sinf(a),sqrtf(1-t)});
    }
    struct Row{int chart,row;};
    vector<Row> rows;
    for(int i=0;i<(int)rects.size();i++)for(int r=0;r<rects[i].h;r++)rows.push_back({i,r});
    vector<float> weights(S*S);
    #pragma omp parallel for schedule(dynamic,8)
    for(int i=0;i<(int)rows.size();i++){
        auto [k,y]=rows[i];auto r=rects[k];auto &v=verts[r.start];
        V u=verts[r.start+1].p-v.p,w=verts[r.start+2].p-v.p;
        V right=u.unit(),n=v.n.unit(),up=n.cross(right);
        for(int x=0;x<r.w;x++){
            V p=v.p+u*((x+.5f)/r.w)+w*((y+.5f)/r.h)+n*.002f;
            int z=(r.y+y)*S+r.x+x;
            float angle=((uint32_t(z)*2654435761u)>>16)*.0000958738f;
            float c=cosf(angle),s=sinf(angle);
            V X=right*c+up*s,Y=up*c-right*s;
            float total=0;
            for(auto d:rays)total+=trace(p,X*d.x+Y*d.y+n*d.z);
            weights[z]=total/samples;
        }
    }
    // One clamped 3x3 filter inside each chart; duplicate its edge for linear filtering.
    for(auto r:rects){
        for(int y=-1;y<=r.h;y++)for(int x=-1;x<=r.w;x++){
            float total=0;
            for(int dy=-1;dy<=1;dy++)for(int dx=-1;dx<=1;dx++){
                int u=clamp(clamp(x,0,r.w-1)+dx,0,r.w-1);
                int v=clamp(clamp(y,0,r.h-1)+dy,0,r.h-1);
                total+=weights[(r.y+v)*S+r.x+u]*(dx?1:2)*(dy?1:2);
            }
            map[(r.y+y)*S+r.x+x]=uint8_t(lroundf(min(1.f,total/16.f)*255.f));
        }
    }
    ofstream out("atlas.bin",ios::binary);out.write((char*)map.data(),map.size());
    return out.good()?0:2;
}
