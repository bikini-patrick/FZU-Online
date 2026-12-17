// Offline CPU bake in metres. Input follows the exact V8.1 WebGL chunk order.
#include <algorithm>
#include <array>
#include <cmath>
#include <cstdint>
#include <iostream>
#include <fstream>
#include <vector>
#include <stdexcept>
#include <tuple>
#include <omp.h>
using namespace std;
using Byte=uint8_t;
struct V {
    float x,y,z;
    float at(int d)const{return d==0?x:d==1?y:z;}
    V operator+(V b)const{return {x+b.x,y+b.y,z+b.z};}
    V operator-(V b)const{return {x-b.x,y-b.y,z-b.z};}
    V operator*(float s)const{return {x*s,y*s,z*s};}
    float dot(V b)const{return x*b.x+y*b.y+z*b.z;}
    V cross(V b)const{return {y*b.z-z*b.y,z*b.x-x*b.z,x*b.y-y*b.x};}
    float length()const{return sqrtf(dot(*this));}
    V unit()const{return *this*(1.f/length());}
};
struct Tri { V p,a,b; V center()const{return p+(a+b)*(1.f/3.f);} };
struct Box{
    V lo{1e9f,1e9f,1e9f}, hi{-1e9f,-1e9f,-1e9f};
    void push(V p){
        lo={min(lo.x,p.x),min(lo.y,p.y),min(lo.z,p.z)};
        hi={max(hi.x,p.x),max(hi.y,p.y),max(hi.z,p.z)};
    }
    bool hit(V p,V inv,float far)const{
        V a=lo-p,b=hi-p;
        float x=a.x*inv.x,X=b.x*inv.x,y=a.y*inv.y,Y=b.y*inv.y,z=a.z*inv.z,Z=b.z*inv.z;
        return max(max(0.f,min(x,X)),max(min(y,Y),min(z,Z)))<=min(min(far,max(x,X)),min(max(y,Y),max(z,Z)));
    }
};
struct Node{Box box; int first,last;}; // negative first = left child
vector<Node> tree;
vector<Tri> triangles;
int build(int l,int r){
    Box box,centers;
    for(int i=l;i<r;i++){
        auto &t=triangles[i];
        box.push(t.p);box.push(t.p+t.a);box.push(t.p+t.b);
        centers.push(t.center());
    }
    int root=tree.size();
    tree.push_back({box,l,r});
    if(r-l>6){
        V e=centers.hi-centers.lo;
        int d=e.x>e.y?0:1;
        if(e.z>e.at(d))d=2;
        int mid=l+(r-l)/2;
        auto begin=triangles.begin();
        nth_element(begin+l,begin+mid,begin+r,[d](const Tri&a,const Tri&b){return a.center().at(d)<b.center().at(d);});
        int left=build(l,mid), right=build(mid,r);
        tree[root].first=-left;tree[root].last=right;
    }
    return root;
}
// Local detail, window recesses, and covered walkways share one nearest hit.
// Smooth radius cut-off, with a flat shoulder near the emitter to reduce
// sensitivity to millimetre offsets in tightly packed trim.
const float radius=4.2f;
float falloff(float h, float r){
    float t=min(1.f,h/r);
    return (1.f-t)*(1.f-t)*(1.f+2.f*t);
}
float occlusion(float t){
    return .19f*falloff(t,.44f)+.46f*falloff(t,1.54f)+.35f*falloff(t,radius);
}
float ray(V p,V d){
    auto inverse=[](float f){return abs(f)<1e-10f?1e10f:1.f/f;};
    V inv{inverse(d.x),inverse(d.y),inverse(d.z)};
    float far=radius;
    int stack[64]={},top=1;
    while(top){
        auto &node=tree[stack[--top]];
        if(!node.box.hit(p,inv,far))continue;
        if(node.first<0){
            stack[top++]=-node.first;stack[top++]=node.last;
            continue;
        }
        for(int i=node.first;i<node.last;i++){
            auto &q=triangles[i];
            V e=d.cross(q.b);
            float det=e.dot(q.a);
            if(abs(det)<1e-9f)continue;
            V t=p-q.p;
            float u=t.dot(e)/det;
            if(u<0||u>1)continue;
            V c=t.cross(q.a);
            float v=d.dot(c)/det;
            if(v<0||u+v>1)continue;
            float h=q.b.dot(c)/det;
            if(h>.003f&&h<far)far=h;
        }
    }
    return far;
}
struct Raw { uint16_t x,y,z; Byte r,g,b,m; };
static_assert(sizeof(Raw)==10);
struct Chunk { int id,count; V lo,span; };
static_assert(sizeof(Chunk)==32);
struct Key {uint64_t vertex;uint32_t normal;int idx;};
struct Probe{V p,n;};
vector<Probe> probes;
vector<int> probeFor;
vector<float> weight;
vector<V> directions;

void append(const Chunk &ch,const vector<Raw> &data,int start){
    if(ch.id==17||ch.id==11||ch.id==13)return;
    vector<Key> order;
    vector<V> normals(ch.count);
    auto decode=[&](Raw q){
        return ch.lo+V{q.x*ch.span.x,q.y*ch.span.y,q.z*ch.span.z}*(1.f/65535.f);
    };
    for(int i=0;i<ch.count;i++){
        int j=i*3;
        Byte m=data[j].m;
        if(m==1||m==2||m==3||m==7||m==9||m==10)continue;
        V p=decode(data[j]),a=decode(data[j+1])-p,b=decode(data[j+2])-p;
        V cross=a.cross(b);
        float area2=cross.length();
        if(area2<.00005f)continue;
        float longest=max({a.length(),b.length(),(a-b).length()});
        if(longest>28)continue;
        triangles.push_back({p,a,b});
        // Taper long spans and broad triangles where interpolation would paint false streaks.
        const float fade=clamp((18.f-longest)/13.f,0.f,1.f)*clamp((42.f-area2)/32.f,0.f,1.f);
        if(fade<.06f||(m==4&&area2>7.f))continue;
        V n=normals[i]=cross*(1.f/area2);
        auto oct=[](float x){return uint32_t(lroundf(x*126)+127);};
        const uint32_t angle=oct(n.x)<<16|oct(n.y)<<8|oct(n.z);
        for(int k=j;k<j+3;k++){
            auto v=data[k];
            uint64_t id=uint64_t(v.x)<<32|uint64_t(v.y)<<16|v.z;
            order.push_back({id,angle,k});
            weight[start+k]=fade;
        }
    }
    sort(order.begin(),order.end(),[](Key a,Key b){return tie(a.vertex,a.normal,a.idx)<tie(b.vertex,b.normal,b.idx);});
    Key prev{};
    for(auto k:order){
        if(k.vertex!=prev.vertex||k.normal!=prev.normal){
            probes.push_back({decode(data[k.idx]),normals[k.idx/3]});
            prev=k;
        }
        probeFor[start+k.idx]=int(probes.size())-1;
    }
}
float blocked(Probe a){
    const V n=a.n,p=a.p+n*.012f;
    V u=(abs(n.z)>.95f?V{0,1,0}:V{0,0,1}).cross(n).unit(),v=n.cross(u);
    float total=0;
    for(auto d:directions){
        float t=ray(p,u*d.x+v*d.y+n*d.z);
        total+=occlusion(t);
    }
    return total/directions.size();
}
int main(int argc,char**argv){
    if(argc!=3)return 1;
    int samples=stoi(argv[1]);omp_set_num_threads(stoi(argv[2]));
    // Paired azimuths preserve lateral symmetry at opposite window jambs.
    // The projected disk is uniform, so samples are cosine weighted.
    if(samples<8 || samples%2)return 1;
    for(int i=0;i<samples/2;i++){
        float f=(i+.5f)*2.f/samples,a=i*1.94161104f+.164f;
        V d{sqrtf(f)*cosf(a),sqrtf(f)*sinf(a),sqrtf(1-f)};
        directions.push_back(d);
        directions.push_back({-d.x,-d.y,d.z});
    }
    ifstream input("mesh.bin",ios::binary);
    int n;input.read((char*)&n,sizeof(n));
    if(!input||n<=0||n>10000000)return 2;
    probeFor.assign(n,-1);weight.assign(n,0.f);
    probes.reserve(n);triangles.reserve(n/3);tree.reserve(n/3);
    for(int i=0;i<n;){
        Chunk ch;input.read((char*)&ch,sizeof(ch));
        if(!input||ch.count<=0||ch.count>(n-i)/3)return 3;
        vector<Raw> data(ch.count*3);
        input.read((char*)data.data(),data.size()*sizeof(Raw));
        if(!input)return 4;
        append(ch,data,i);i+=ch.count*3;
    }
    build(0,triangles.size());
    cerr<<triangles.size()<<" blockers, "<<probes.size()<<" probes, "<<samples<<" rays/probe"<<endl;
    vector<float> amount(probes.size());
    const int step=200000;
    for(int first=0;first<int(probes.size());first+=step){
        int end=min(first+step,int(probes.size()));
        #pragma omp parallel for schedule(dynamic,128)
        for(int i=first;i<end;i++)amount[i]=blocked(probes[i]);
        cerr<<end<<" probes done"<<endl;
    }
    vector<Byte> out(n,255);
    for(int k=0;k<n;k++)if(probeFor[k]>=0){
        int a=lroundf(63.f*weight[k]*amount[probeFor[k]]);
        out[k]=Byte(255-lroundf(a*255.f/63.f));
    }
    ofstream output("visibility.raw",ios::binary);
    output.write((char*)out.data(),out.size());return output.good()?0:5;
}
